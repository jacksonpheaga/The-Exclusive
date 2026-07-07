const WHATSAPP_NUMBER = "26778244407";
const FALLBACK_IMAGE = "assets/images/products/classic-gold-necklace.svg";
const WISHLIST_KEY = "the-exclusive-wishlist";

const params = new URLSearchParams(location.search);
const navLinks = document.querySelector("[data-nav-links]");
const menuToggle = document.querySelector(".menu-toggle");
const wishlistCountEls = document.querySelectorAll("[data-wishlist-count]");
const schemaJson = document.querySelector("[data-schema-json]");
const footerWhatsApp = document.querySelector("[data-footer-whatsapp]");
let allProducts = [];
let activeGallery = [];
let activeImageIndex = 0;
let touchStartX = 0;

function getStoredIds(key) {
  try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; }
}

function setStoredIds(key, ids) {
  localStorage.setItem(key, JSON.stringify([...new Set(ids)]));
}

function updateWishlistCount() {
  const count = getStoredIds(WISHLIST_KEY).length;
  wishlistCountEls.forEach((el) => (el.textContent = String(count)));
}

function formatPrice(price) {
  return `P${Number(price || 0).toFixed(2).replace(/\.00$/, "")}`;
}

function normalizeText(value) {
  return String(value || "").toLowerCase().trim();
}

function escapeHtml(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function getProductUrl(product) {
  return `product.html?id=${encodeURIComponent(product.id)}`;
}

function getProductImages(product) {
  const images = [product.image_url, product.gallery_image_1, product.gallery_image_2, product.gallery_image_3, product.gallery_image_4].filter(Boolean);
  return images.length ? images : [FALLBACK_IMAGE];
}

function getStockStatus(product) {
  const quantity = Number(product.stock_quantity || 0);
  if (quantity === 0) return { label: "Sold Out", className: "sold-out", canEnquire: false };
  if (quantity <= 5) return { label: "Low Stock", className: "low-stock", canEnquire: true };
  return { label: "In Stock", className: "in-stock", canEnquire: true };
}

function getRating(product) {
  return Number(product.average_rating || product.rating || 0);
}

function getReviewCount(product) {
  return Number(product.review_count || 0);
}

function getBadges(product) {
  return [product.is_new && "New Arrival", product.is_best_seller && "Best Seller", product.is_limited && "Limited Edition", product.is_sale && "Sale"].filter(Boolean);
}

function createWhatsAppMessage(product, stockStatus) {
  const basePath = location.pathname.replace(/[^/]*$/, "");
  return `Hello The Exclusive, I am interested in this product:\n\nProduct: ${product.name}\nCategory: ${product.category}\nPrice: ${formatPrice(product.price)}\nAvailability: ${stockStatus.label}\nLink: ${location.origin}${basePath}${getProductUrl(product)}\nImage: ${getProductImages(product)[0]}\n\nIs it still available?`;
}

function createWhatsAppLink(product, stockStatus) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(createWhatsAppMessage(product, stockStatus))}`;
}

function createWhatsAppAttrs(product, stockStatus) {
  return `href="${createWhatsAppLink(product, stockStatus)}" data-whatsapp-enquiry data-product-id="${product.id}" data-product-name="${escapeHtml(product.name)}" data-message="${escapeHtml(createWhatsAppMessage(product, stockStatus))}" target="_blank" rel="noopener"`;
}

function toggleWishlist(productId) {
  const ids = getStoredIds(WISHLIST_KEY);
  setStoredIds(WISHLIST_KEY, ids.includes(productId) ? ids.filter((id) => id !== productId) : [...ids, productId]);
  updateWishlistCount();
  renderCurrentPage();
}

function renderProductCard(product, index = 0) {
  const stockStatus = getStockStatus(product);
  const badges = getBadges(product).map((badge) => `<span class="premium-badge">${badge}</span>`).join("");
  const isFavourited = getStoredIds(WISHLIST_KEY).includes(product.id);
  return `<article class="product-card fade-up ${stockStatus.className === "sold-out" ? "is-sold-out" : ""}" style="--stagger:${index}">
    <button class="wishlist-btn ${isFavourited ? "active" : ""}" type="button" data-wishlist-id="${product.id}" aria-label="${isFavourited ? "Remove from" : "Add to"} wishlist">?</button>
    <a class="product-open" href="${getProductUrl(product)}" aria-label="View ${escapeHtml(product.name)}"><div class="product-image-wrap"><img src="${getProductImages(product)[0]}" alt="${escapeHtml(product.name)}" class="product-image" loading="lazy" draggable="false" />${stockStatus.className === "sold-out" ? '<span class="sold-out-badge">Sold Out</span>' : ""}</div></a>
    <div class="product-content"><div class="product-topline"><span class="product-category">${escapeHtml(product.category)}</span><span class="stock-badge ${stockStatus.className}">${stockStatus.label}</span></div><div class="badge-row">${badges}</div><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.description || "Elegant jewellery selected by The Exclusive.")}</p><div class="rating-line">${getRating(product) ? `? ${getRating(product).toFixed(1)} (${getReviewCount(product)})` : "No reviews yet"}</div><div class="product-meta"><strong>${formatPrice(product.price)}</strong>${stockStatus.canEnquire ? `<a class="btn btn-card" ${createWhatsAppAttrs(product, stockStatus)}>Enquire on WhatsApp</a>` : '<button class="btn btn-card" type="button" disabled>Sold Out</button>'}</div></div>
  </article>`;
}

function renderMiniProducts(container, products) {
  container.innerHTML = products.length ? products.map((product) => `<a class="mini-product" href="${getProductUrl(product)}"><img src="${getProductImages(product)[0]}" alt="${escapeHtml(product.name)}" loading="lazy" /><span>${escapeHtml(product.name)}</span><strong>${formatPrice(product.price)}</strong></a>`).join("") : '<div class="catalog-message">No related products yet.</div>';
}

async function loadProducts() {
  if (!isSupabaseConfigured || !supabaseClient) throw new Error("Connect Supabase in js/supabase-config.js to load live products.");
  const { data, error } = await supabaseClient.from("products").select("*").eq("is_visible", true).order("created_at", { ascending: false });
  if (error) throw error;
  allProducts = data || [];
}

async function loadReviews(productId) {
  if (!isSupabaseConfigured || !supabaseClient) return [];
  const { data, error } = await supabaseClient.from("product_reviews").select("*").eq("product_id", productId).eq("is_visible", true).order("created_at", { ascending: false });
  if (error) { console.warn(error); return []; }
  return data || [];
}

function renderGallery(product) {
  const stage = document.querySelector("[data-detail-stage]");
  const thumbs = document.querySelector("[data-detail-thumbs]");
  if (!stage || !thumbs) return;
  stage.innerHTML = `<img src="${activeGallery[activeImageIndex]}" alt="${escapeHtml(product.name)}" draggable="false" />`;
  thumbs.innerHTML = activeGallery.map((src, index) => `<button class="${index === activeImageIndex ? "active" : ""}" type="button" data-gallery-index="${index}"><img src="${src}" alt="${escapeHtml(product.name)} view ${index + 1}" /></button>`).join("");
}

function moveGallery(product, direction) {
  activeImageIndex = (activeImageIndex + direction + activeGallery.length) % activeGallery.length;
  renderGallery(product);
}

async function renderProductDetail() {
  const shell = document.querySelector("[data-product-detail]");
  const related = document.querySelector("[data-related-list]");
  const id = params.get("id");
  await loadProducts();
  const product = allProducts.find((item) => String(item.id) === String(id));
  if (!product) { shell.innerHTML = '<div class="catalog-message">Product not found. It may be hidden or sold out.</div>'; return; }
  activeGallery = getProductImages(product);
  const stockStatus = getStockStatus(product);
  const reviews = await loadReviews(product.id);
  const badges = getBadges(product).map((badge) => `<span class="premium-badge">${badge}</span>`).join("");
  const isFavourited = getStoredIds(WISHLIST_KEY).includes(product.id);
  document.title = `${product.name} | The Exclusive`;
  document.querySelector('meta[name="description"]')?.setAttribute("content", product.seo_description || product.description || `${product.name} from The Exclusive jewellery collection.`);
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", `${product.name} | The Exclusive`);
  document.querySelector('meta[property="og:image"]')?.setAttribute("content", activeGallery[0]);
  shell.innerHTML = `<div class="product-detail-layout fade-up visible">
    <div class="detail-gallery"><div class="detail-stage" data-detail-stage></div><button class="gallery-nav gallery-prev" type="button" data-gallery-prev aria-label="Previous image">&lsaquo;</button><button class="gallery-nav gallery-next" type="button" data-gallery-next aria-label="Next image">&rsaquo;</button><div class="modal-thumbs" data-detail-thumbs></div></div>
    <article class="detail-info"><p class="eyebrow">${escapeHtml(product.category)}</p><h1>${escapeHtml(product.name)}</h1><div class="badge-row">${badges}</div><p>${escapeHtml(product.description || "Elegant jewellery selected by The Exclusive.")}</p><div class="detail-price-row"><strong>${formatPrice(product.price)}</strong><span class="stock-badge ${stockStatus.className}">${stockStatus.label}</span></div><div class="rating-line">${getRating(product) ? `? ${getRating(product).toFixed(1)} (${getReviewCount(product)} reviews)` : "No reviews yet"}</div><div class="detail-actions">${stockStatus.canEnquire ? `<a class="btn btn-primary" ${createWhatsAppAttrs(product, stockStatus)}>Enquire on WhatsApp</a>` : '<button class="btn btn-primary" type="button" disabled>Sold Out</button>'}<button class="btn btn-secondary wishlist-detail ${isFavourited ? "active" : ""}" type="button" data-wishlist-id="${product.id}">${isFavourited ? "Saved" : "Add to Wishlist"}</button></div><div class="trust-list"><span>Authentic jewellery styling</span><span>Secure WhatsApp ordering</span><span>Fast Botswana-based response</span></div></article>
  </div><section class="detail-reviews"><div class="section-heading"><p class="eyebrow">Customer reviews</p><h2>What Customers Say</h2></div>${reviews.length ? reviews.map((review) => `<article class="review-card"><strong>${escapeHtml(review.customer_name)}</strong><span>? ${review.rating}/5</span><p>${escapeHtml(review.comment || "")}</p></article>`).join("") : '<div class="catalog-message">No visible reviews yet.</div>'}</section><div class="sticky-whatsapp-cta">${stockStatus.canEnquire ? `<a class="btn btn-primary" ${createWhatsAppAttrs(product, stockStatus)}>Enquire on WhatsApp</a>` : '<button class="btn btn-primary" type="button" disabled>Sold Out</button>'}</div>`;
  renderGallery(product);
  renderMiniProducts(related, allProducts.filter((item) => item.category === product.category && item.id !== product.id).slice(0, 6));
  schemaJson.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "Product", name: product.name, description: product.description, image: activeGallery, category: product.category, aggregateRating: getRating(product) ? { "@type": "AggregateRating", ratingValue: getRating(product), reviewCount: getReviewCount(product) } : undefined, offers: { "@type": "Offer", priceCurrency: "BWP", price: Number(product.price || 0), availability: stockStatus.canEnquire ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" } });
  shell.addEventListener("click", (event) => {
    const thumb = event.target.closest("[data-gallery-index]");
    if (thumb) { activeImageIndex = Number(thumb.dataset.galleryIndex); renderGallery(product); }
    if (event.target.closest("[data-gallery-next]")) moveGallery(product, 1);
    if (event.target.closest("[data-gallery-prev]")) moveGallery(product, -1);
  });
  shell.querySelector("[data-detail-stage]")?.addEventListener("touchstart", (event) => { touchStartX = event.touches[0].clientX; }, { passive: true });
  shell.querySelector("[data-detail-stage]")?.addEventListener("touchend", (event) => { const delta = event.changedTouches[0].clientX - touchStartX; if (Math.abs(delta) > 40) moveGallery(product, delta < 0 ? 1 : -1); });
}

function collectionMatches(product, collection) {
  const key = normalizeText(collection);
  const haystack = normalizeText(`${product.name} ${product.category} ${product.description} ${product.collection || ""}`);
  if (key === "trending") return product.is_new || product.is_best_seller || haystack.includes("trending");
  return haystack.includes(key);
}

function renderCollectionProducts() {
  const grid = document.querySelector("[data-collection-products]");
  const query = normalizeText(document.querySelector("[data-page-search]")?.value);
  const sort = document.querySelector("[data-page-sort]")?.value || "newest";
  const collection = params.get("collection") || "Wedding";
  let products = allProducts.filter((product) => collectionMatches(product, collection));
  products = products.filter((product) => !query || normalizeText(`${product.name} ${product.category} ${product.description}`).includes(query));
  products.sort((a, b) => sort === "highest-price" ? Number(b.price || 0) - Number(a.price || 0) : sort === "lowest-price" ? Number(a.price || 0) - Number(b.price || 0) : sort === "best-rated" ? getRating(b) - getRating(a) : new Date(b.created_at || 0) - new Date(a.created_at || 0));
  grid.innerHTML = products.length ? products.map(renderProductCard).join("") : '<div class="catalog-message">No products found in this collection yet.</div>';
}

async function renderCollectionPage() {
  const collection = params.get("collection") || "Wedding";
  await loadProducts();
  const title = `${collection} Collection`;
  const description = `Explore ${collection.toLowerCase()} jewellery selected by The Exclusive for polished styling, gifting, and WhatsApp ordering.`;
  document.title = `${title} | The Exclusive`;
  document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", `${title} | The Exclusive`);
  document.querySelector("[data-collection-hero]").innerHTML = `<div class="container collection-hero-inner"><div><p class="eyebrow">Curated collection</p><h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p></div><img src="assets/images/brand/logo.png" alt="" aria-hidden="true" /></div>`;
  renderCollectionProducts();
  schemaJson.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "CollectionPage", name: title, description, url: location.href });
  document.querySelector("[data-page-search]")?.addEventListener("input", renderCollectionProducts);
  document.querySelector("[data-page-sort]")?.addEventListener("change", renderCollectionProducts);
}

function renderCurrentPage() {
  if (document.body.hasAttribute("data-product-detail-page")) renderProductDetail().catch(showPageError);
  if (document.body.hasAttribute("data-collection-page")) renderCollectionPage().catch(showPageError);
}

function showPageError(error) {
  console.error(error);
  const target = document.querySelector("[data-product-detail]") || document.querySelector("[data-collection-products]");
  if (target) target.innerHTML = `<div class="catalog-message">${escapeHtml(error.message || "Could not load this page right now.")}</div>`;
}

async function trackWhatsAppEnquiry(link) {
  const record = { product_id: link.dataset.productId || null, product_name: link.dataset.productName || null, message: link.dataset.message || link.href, source: "whatsapp" };
  if (isSupabaseConfigured && supabaseClient && record.product_id) {
    const { error } = await supabaseClient.from("enquiries").insert(record);
    if (error) console.warn("Could not track WhatsApp enquiry", error);
  }
}

document.addEventListener("click", async (event) => {
  const wishButton = event.target.closest("[data-wishlist-id]");
  if (wishButton) { event.preventDefault(); toggleWishlist(wishButton.dataset.wishlistId); return; }
  const link = event.target.closest("[data-whatsapp-enquiry]");
  if (!link) return;
  event.preventDefault();
  await trackWhatsAppEnquiry(link);
  window.open(link.href, link.target || "_blank", "noopener");
});

menuToggle?.addEventListener("click", () => {
  const isOpen = navLinks.classList.toggle("open");
  document.body.classList.toggle("menu-open", isOpen);
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

document.addEventListener("contextmenu", (event) => event.target.closest(".product-image-wrap, .detail-stage") && event.preventDefault());
document.addEventListener("dragstart", (event) => event.target.closest(".product-image-wrap, .detail-stage") && event.preventDefault());
footerWhatsApp && (footerWhatsApp.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello The Exclusive, I would like to enquire about your jewellery collection.")}`);
updateWishlistCount();
renderCurrentPage();