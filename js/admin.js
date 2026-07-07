const productForm = document.querySelector("[data-product-form]");
const adminProducts = document.querySelector("[data-admin-products]");
const adminMessage = document.querySelector("[data-admin-message]");
const summaryGrid = document.querySelector("[data-summary-grid]");
const formTitle = document.querySelector("[data-form-title]");
const submitButton = document.querySelector("[data-submit-button]");
const resetFormButton = document.querySelector("[data-reset-form]");
const adminSearch = document.querySelector("[data-admin-search]");
const adminFilter = document.querySelector("[data-admin-filter]");
const adminSort = document.querySelector("[data-admin-sort]");
const paginationEl = document.querySelector("[data-admin-pagination]");
const bulkCategory = document.querySelector("[data-bulk-category]");
const bulkStock = document.querySelector("[data-bulk-stock]");
const bulkBadge = document.querySelector("[data-bulk-badge]");
const exportCsvButton = document.querySelector("[data-export-csv]");
const importCsvInput = document.querySelector("[data-import-csv]");
const lowStockAlertsEl = document.querySelector("[data-low-stock-alerts]");
const enquiryAnalyticsEl = document.querySelector("[data-enquiry-analytics]");
const reviewModerationEl = document.querySelector("[data-review-moderation]");
const collectionManagementEl = document.querySelector("[data-collection-management]");

const STORAGE_BUCKET = "product-images";
const FALLBACK_IMAGE = "assets/images/products/classic-gold-necklace.svg";
const PAGE_SIZE = 8;
let productsCache = [];
let currentPage = 1;

function showAdminMessage(message, type = "info") {
  adminMessage.textContent = message;
  adminMessage.dataset.type = type;
}

function formatPrice(price) {
  return `P${Number(price || 0).toFixed(2).replace(/\.00$/, "")}`;
}

function normalizeText(value) {
  return String(value || "").toLowerCase().trim();
}

function getInventoryStatus(product) {
  if (!product.is_visible) return { label: "Hidden", className: "hidden" };
  const quantity = Number(product.stock_quantity || 0);
  if (quantity === 0) return { label: "Sold Out", className: "sold-out" };
  if (quantity <= 5) return { label: "Low Stock", className: "low-stock" };
  return { label: "In Stock", className: "in-stock" };
}

function getSelectedIds() {
  return [...document.querySelectorAll("[data-select-product]:checked")].map((input) => input.value);
}

function buildPayload(imageUrls) {
  const formData = new FormData(productForm);
  return {
    name: formData.get("name").trim(),
    category: formData.get("category"),
    price: Number(formData.get("price")),
    description: formData.get("description").trim(),
    image_url: imageUrls.image_url,
    gallery_image_1: imageUrls.gallery_image_1,
    gallery_image_2: imageUrls.gallery_image_2,
    gallery_image_3: imageUrls.gallery_image_3,
    gallery_image_4: imageUrls.gallery_image_4,
    stock_quantity: Number(formData.get("stock_quantity")),
    is_visible: formData.get("is_visible") === "on",
    collection: formData.get("collection"),
    is_new: formData.get("is_new") === "on",
    is_best_seller: formData.get("is_best_seller") === "on",
    is_sale: formData.get("is_sale") === "on",
    is_limited: formData.get("is_limited") === "on",
    is_featured: formData.get("is_featured") === "on",
    seo_description: formData.get("seo_description").trim(),
    seo_keywords: formData.get("seo_keywords").trim(),
    display_order: Number(formData.get("display_order") || 0),
  };
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => { URL.revokeObjectURL(objectUrl); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error("Could not read the selected image.")); };
    image.src = objectUrl;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function createDisplayImage(file) {
  const image = await loadImageFromFile(file);
  const scale = Math.min(1, 1200 / image.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = (await canvasToBlob(canvas, "image/webp", 0.86)) || (await canvasToBlob(canvas, "image/jpeg", 0.88));
  if (!blob) throw new Error("Could not create the display image.");
  return new File([blob], `${Date.now()}-the-exclusive-product.webp`, { type: blob.type || "image/webp" });
}

async function uploadProductImage(file) {
  if (!file || file.size === 0) return null;
  // Browser-side image protections are deterrents only; visible images can still be captured.
  const displayFile = await createDisplayImage(file);
  const filePath = `${Date.now()}-${displayFile.name}`;
  const { error } = await supabaseClient.storage.from(STORAGE_BUCKET).upload(filePath, displayFile, {
    cacheControl: "3600",
    contentType: displayFile.type,
    upsert: false,
  });
  if (error) throw error;
  return supabaseClient.storage.from(STORAGE_BUCKET).getPublicUrl(filePath).data.publicUrl;
}

async function collectImageUrls() {
  const imageKeys = ["image_url", "gallery_image_1", "gallery_image_2", "gallery_image_3", "gallery_image_4"];
  const fileKeys = ["image_file", "gallery_file_1", "gallery_file_2", "gallery_file_3", "gallery_file_4"];
  const urls = {};
  for (let index = 0; index < imageKeys.length; index++) {
    const uploaded = await uploadProductImage(productForm.elements[fileKeys[index]]?.files?.[0]);
    urls[imageKeys[index]] = uploaded || productForm.elements[imageKeys[index]]?.value?.trim() || null;
  }
  return urls;
}

async function loadAdminProducts() {
  if (!isSupabaseConfigured || !supabaseClient) {
    adminProducts.innerHTML = '<p class="admin-empty">Add your Supabase URL and anon key in js/supabase-config.js.</p>';
    return;
  }
  adminProducts.innerHTML = '<p class="admin-empty">Loading products...</p>';
  const { data, error } = await supabaseClient.from("products").select("*").order("created_at", { ascending: false });
  if (error) {
    console.error(error);
    adminProducts.innerHTML = '<p class="admin-empty">Could not load products.</p>';
    return;
  }
  productsCache = data || [];
  renderSummary();
  renderAdminProducts();
}


async function loadAdminInsights() {
  const [reviewsResult, enquiriesResult, collectionsResult] = await Promise.all([
    supabaseClient.from("product_reviews").select("*").order("created_at", { ascending: false }).limit(20),
    supabaseClient.from("enquiries").select("*").order("created_at", { ascending: false }).limit(30),
    supabaseClient.from("collections").select("*").order("display_order", { ascending: true }),
  ]);
  reviewsCache = reviewsResult.data || [];
  enquiriesCache = enquiriesResult.data || [];
  collectionsCache = collectionsResult.data || [];
  [reviewsResult.error, enquiriesResult.error, collectionsResult.error].filter(Boolean).forEach((error) => console.warn(error));
}

function renderAdminInsights() {
  if (lowStockAlertsEl) {
    const lowStock = productsCache.filter((product) => Number(product.stock_quantity || 0) <= 5).slice(0, 6);
    lowStockAlertsEl.innerHTML = lowStock.length ? lowStock.map((product) => `<div class="insight-row"><span>${product.name}</span><strong>${Number(product.stock_quantity || 0)} left</strong></div>`).join("") : '<p class="admin-empty">No low stock alerts.</p>';
  }
  if (enquiryAnalyticsEl) {
    const byProduct = enquiriesCache.reduce((map, enquiry) => { const key = enquiry.product_name || "General enquiry"; map[key] = (map[key] || 0) + 1; return map; }, {});
    const rows = Object.entries(byProduct).slice(0, 6);
    enquiryAnalyticsEl.innerHTML = rows.length ? rows.map(([name, count]) => `<div class="insight-row"><span>${name}</span><strong>${count}</strong></div>`).join("") : '<p class="admin-empty">No tracked enquiries yet.</p>';
  }
  if (reviewModerationEl) {
    reviewModerationEl.innerHTML = reviewsCache.length ? reviewsCache.slice(0, 6).map((review) => `<div class="insight-card"><div><strong>${review.customer_name}</strong><span> ${review.rating}/5</span></div><p>${review.comment || "No comment"}</p><button class="small-btn" type="button" data-review-toggle="${review.id}" data-review-visible="${!review.is_visible}">${review.is_visible ? "Hide" : "Show"}</button></div>`).join("") : '<p class="admin-empty">No reviews to moderate.</p>';
  }
  if (collectionManagementEl) {
    collectionManagementEl.innerHTML = collectionsCache.length ? collectionsCache.map((collection) => `<div class="insight-row"><span>${collection.name}</span><button class="small-btn" type="button" data-collection-toggle="${collection.id}" data-collection-visible="${!collection.is_visible}">${collection.is_visible ? "Visible" : "Hidden"}</button></div>`).join("") : '<p class="admin-empty">Default collections will appear after running the migration.</p>';
  }
}

async function updateReviewVisibility(reviewId, isVisible) {
  const { error } = await supabaseClient.from("product_reviews").update({ is_visible: isVisible }).eq("id", reviewId);
  if (error) return showAdminMessage(error.message, "error");
  await loadAdminProducts();
}

async function updateCollectionVisibility(collectionId, isVisible) {
  const { error } = await supabaseClient.from("collections").update({ is_visible: isVisible }).eq("id", collectionId);
  if (error) return showAdminMessage(error.message, "error");
  await loadAdminProducts();
}
function animateNumber(element, value) {
  let start = 0;
  const duration = 450;
  const startTime = performance.now();
  function tick(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    element.textContent = String(Math.round(start + (value - start) * progress));
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function renderSummary() {
  const categories = new Set(productsCache.map((product) => product.category).filter(Boolean)).size;
  const stats = [
    ["Total Products", productsCache.length],
    ["Visible Products", productsCache.filter((p) => p.is_visible).length],
    ["Hidden Products", productsCache.filter((p) => !p.is_visible).length],
    ["Low Stock Products", productsCache.filter((p) => p.stock_quantity > 0 && p.stock_quantity <= 5).length],
    ["Sold Out Products", productsCache.filter((p) => Number(p.stock_quantity || 0) === 0).length],
    ["Total Categories", categories],
    ["Total Wishlist Items", 0],
    ["Total Customer Reviews", productsCache.reduce((sum, p) => sum + Number(p.review_count || 0), 0)],
    ["WhatsApp Enquiries", 0],
  ];
  summaryGrid.innerHTML = stats.map(([label]) => `<article class="summary-card"><span>${label}</span><strong data-counter>0</strong></article>`).join("");
  summaryGrid.querySelectorAll("[data-counter]").forEach((el, index) => animateNumber(el, stats[index][1]));
}

function getFilteredAdminProducts() {
  let products = [...productsCache];
  const query = normalizeText(adminSearch?.value);
  const filter = adminFilter?.value || "all";
  products = products.filter((product) => {
    const status = getInventoryStatus(product).className;
    const matchesSearch = !query || normalizeText(`${product.name} ${product.category} ${product.description}`).includes(query);
    const matchesFilter = filter === "all" || (filter === "visible" && product.is_visible) || (filter === "hidden" && !product.is_visible) || status === filter;
    return matchesSearch && matchesFilter;
  });
  products.sort((a, b) => {
    const sort = adminSort?.value || "newest";
    if (sort === "oldest") return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    if (sort === "name") return String(a.name).localeCompare(String(b.name));
    if (sort === "highest-price") return Number(b.price || 0) - Number(a.price || 0);
    if (sort === "lowest-price") return Number(a.price || 0) - Number(b.price || 0);
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });
  return products;
}

function renderAdminProducts() {
  const filtered = getFilteredAdminProducts();
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, pages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  if (!visible.length) {
    adminProducts.innerHTML = '<p class="admin-empty">No products match your filters.</p>';
  } else {
    adminProducts.innerHTML = visible.map((product) => {
      const status = getInventoryStatus(product);
      const badges = [product.is_featured && "Featured", product.is_new && "New", product.is_best_seller && "Best Seller", product.is_sale && "Sale", product.is_limited && "Limited"].filter(Boolean).join(" | ");
      return `<article class="admin-product"><input type="checkbox" value="${product.id}" data-select-product /><div class="product-image-wrap admin-image-wrap"><img src="${product.image_url || FALLBACK_IMAGE}" alt="${product.name}" class="product-image" loading="lazy" draggable="false" /></div><div class="admin-product-info"><div class="admin-product-title"><h3>${product.name}</h3><span class="stock-badge ${status.className}">${status.label}</span></div><p>${product.category} | ${formatPrice(product.price)} | Stock: ${product.stock_quantity}</p><p>${badges || "No badges"}</p><label class="stock-editor">Quick stock <input type="number" min="0" step="1" value="${product.stock_quantity}" data-stock-input="${product.id}" /></label></div><div class="admin-actions"><button class="small-btn" type="button" data-edit-id="${product.id}">Edit</button><button class="small-btn" type="button" data-feature-id="${product.id}">${product.is_featured ? "Unfeature" : "Feature"}</button><button class="small-btn" type="button" data-toggle-id="${product.id}">${product.is_visible ? "Hide" : "Show"}</button><button class="small-btn danger" type="button" data-delete-id="${product.id}">Delete</button></div></article>`;
    }).join("");
  }
  paginationEl.innerHTML = `<button class="small-btn" type="button" data-page="prev" ${currentPage === 1 ? "disabled" : ""}>Prev</button><span>Page ${currentPage} of ${pages}</span><button class="small-btn" type="button" data-page="next" ${currentPage === pages ? "disabled" : ""}>Next</button>`;
}

function resetForm() {
  productForm.reset();
  productForm.elements.id.value = "";
  productForm.elements.is_visible.checked = true;
  formTitle.textContent = "Add Product";
  submitButton.textContent = "Add Product";
  showAdminMessage("");
}

function fillFormForEdit(product) {
  ["id", "name", "category", "price", "description", "stock_quantity", "image_url", "gallery_image_1", "gallery_image_2", "gallery_image_3", "gallery_image_4", "collection", "seo_description", "seo_keywords", "display_order"].forEach((key) => {
    if (productForm.elements[key]) productForm.elements[key].value = product[key] || "";
  });
  ["is_visible", "is_new", "is_best_seller", "is_sale", "is_limited", "is_featured"].forEach((key) => {
    if (productForm.elements[key]) productForm.elements[key].checked = Boolean(product[key]);
  });
  formTitle.textContent = "Edit Product";
  submitButton.textContent = "Update Product";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function saveProduct(event) {
  event.preventDefault();
  try {
    showAdminMessage("Saving product...");
    const payload = buildPayload(await collectImageUrls());
    const editingId = productForm.elements.id.value;
    const response = editingId ? await supabaseClient.from("products").update(payload).eq("id", editingId) : await supabaseClient.from("products").insert(payload);
    if (response.error) throw response.error;
    showAdminMessage(editingId ? "Product updated." : "Product added.", "success");
    resetForm();
    await loadAdminProducts();
  } catch (error) {
    console.error(error);
    showAdminMessage(error.message || "Could not save product.", "error");
  }
}

async function updateProducts(ids, payload) {
  if (!ids.length) return showAdminMessage("Select at least one product first.", "error");
  const { error } = await supabaseClient.from("products").update(payload).in("id", ids);
  if (error) return showAdminMessage(error.message, "error");
  await loadAdminProducts();
}

async function deleteProducts(ids) {
  if (!ids.length || !confirm(`Delete ${ids.length} selected product(s)?`)) return;
  const { error } = await supabaseClient.from("products").delete().in("id", ids);
  if (error) return showAdminMessage(error.message, "error");
  await loadAdminProducts();
}

function exportCsv() {
  const headers = ["name", "category", "price", "description", "stock_quantity", "is_visible", "collection", "image_url"];
  const rows = [headers.join(","), ...productsCache.map((p) => headers.map((h) => `"${String(p[h] ?? "").replace(/"/g, '""')}"`).join(","))];
  const blob = new Blob([rows.join("\n")], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "the-exclusive-products.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

async function importCsv(file) {
  if (!file) return;
  const text = await file.text();
  const [headerLine, ...lines] = text.split(/\r?\n/).filter(Boolean);
  const headers = headerLine.split(",").map((h) => h.replace(/"/g, "").trim());
  const rows = lines.map((line) => Object.fromEntries(line.split(",").map((value, i) => [headers[i], value.replace(/^"|"$/g, "")] )));
  const { error } = await supabaseClient.from("products").insert(rows);
  if (error) return showAdminMessage(error.message, "error");
  await loadAdminProducts();
}

document.addEventListener("contextmenu", (event) => event.target.closest(".product-image-wrap") && event.preventDefault());
document.addEventListener("dragstart", (event) => event.target.closest(".product-image-wrap") && event.preventDefault());
productForm.addEventListener("submit", saveProduct);
resetFormButton.addEventListener("click", resetForm);
[adminSearch, adminFilter, adminSort].forEach((el) => el?.addEventListener("input", () => { currentPage = 1; renderAdminProducts(); }));
adminProducts.addEventListener("click", async (event) => {
  const edit = event.target.closest("[data-edit-id]");
  const toggle = event.target.closest("[data-toggle-id]");
  const del = event.target.closest("[data-delete-id]");
  if (edit) fillFormForEdit(productsCache.find((p) => p.id === edit.dataset.editId));
  if (toggle) { const p = productsCache.find((item) => item.id === toggle.dataset.toggleId); await updateProducts([p.id], { is_visible: !p.is_visible }); }
  if (del) await deleteProducts([del.dataset.deleteId]);
});
adminProducts.addEventListener("change", (event) => event.target.closest("[data-stock-input]") && updateProducts([event.target.dataset.stockInput], { stock_quantity: Number(event.target.value) }));
paginationEl.addEventListener("click", (event) => { const page = event.target.dataset.page; if (!page) return; currentPage += page === "next" ? 1 : -1; renderAdminProducts(); });
document.querySelector("[data-bulk-delete]").addEventListener("click", () => deleteProducts(getSelectedIds()));
document.querySelectorAll("[data-bulk-visible]").forEach((btn) => btn.addEventListener("click", () => updateProducts(getSelectedIds(), { is_visible: btn.dataset.bulkVisible === "true" })));
bulkCategory.addEventListener("change", () => bulkCategory.value && updateProducts(getSelectedIds(), { category: bulkCategory.value }));
bulkStock.addEventListener("change", () => bulkStock.value !== "" && updateProducts(getSelectedIds(), { stock_quantity: Number(bulkStock.value) }));
bulkBadge.addEventListener("change", () => bulkBadge.value && updateProducts(getSelectedIds(), { [bulkBadge.value]: true }));
exportCsvButton.addEventListener("click", exportCsv);
importCsvInput.addEventListener("change", () => importCsv(importCsvInput.files[0]));
reviewModerationEl?.addEventListener("click", (event) => { const button = event.target.closest("[data-review-toggle]"); if (button) updateReviewVisibility(button.dataset.reviewToggle, button.dataset.reviewVisible === "true"); });
collectionManagementEl?.addEventListener("click", (event) => { const button = event.target.closest("[data-collection-toggle]"); if (button) updateCollectionVisibility(button.dataset.collectionToggle, button.dataset.collectionVisible === "true"); });
loadAdminProducts();