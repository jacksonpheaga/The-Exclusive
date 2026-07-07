const productForm = document.querySelector("[data-product-form]");
const adminProducts = document.querySelector("[data-admin-products]");
const adminMessage = document.querySelector("[data-admin-message]");
const summaryGrid = document.querySelector("[data-summary-grid]");
const formTitle = document.querySelector("[data-form-title]");
const submitButton = document.querySelector("[data-submit-button]");
const resetFormButton = document.querySelector("[data-reset-form]");

const STORAGE_BUCKET = "product-images";
const FALLBACK_IMAGE = "assets/images/products/classic-gold-necklace.svg";
let productsCache = [];

function showAdminMessage(message, type = "info") {
  adminMessage.textContent = message;
  adminMessage.dataset.type = type;
}

function formatPrice(price) {
  return `P${Number(price || 0).toFixed(2).replace(/\.00$/, "")}`;
}

function getInventoryStatus(product) {
  if (!product.is_visible) return { label: "Hidden", className: "hidden" };
  const quantity = Number(product.stock_quantity || 0);
  if (quantity === 0) return { label: "Sold Out", className: "sold-out" };
  if (quantity <= 5) return { label: "Low Stock", className: "low-stock" };
  return { label: "In Stock", className: "in-stock" };
}

function productPayloadFromForm(imageUrl) {
  const formData = new FormData(productForm);

  return {
    name: formData.get("name").trim(),
    category: formData.get("category"),
    price: Number(formData.get("price")),
    description: formData.get("description").trim(),
    image_url: imageUrl,
    stock_quantity: Number(formData.get("stock_quantity")),
    is_visible: formData.get("is_visible") === "on",
  };
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read the selected image."));
    };

    image.src = objectUrl;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function createDisplayImage(file) {
  const image = await loadImageFromFile(file);
  const maxWidth = 1200;
  const scale = Math.min(1, maxWidth / image.naturalWidth);
  const width = Math.round(image.naturalWidth * scale);
  const height = Math.round(image.naturalHeight * scale);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  canvas.width = width;
  canvas.height = height;
  context.drawImage(image, 0, 0, width, height);

  const blob =
    (await canvasToBlob(canvas, "image/webp", 0.86)) ||
    (await canvasToBlob(canvas, "image/jpeg", 0.88));

  if (!blob) throw new Error("Could not create the display image.");

  return new File([blob], `${Date.now()}-the-exclusive-product.webp`, {
    type: blob.type || "image/webp",
  });
}

async function uploadProductImage(file) {
  if (!file || file.size === 0) return null;

  // Original clean product images should be kept offline or in a private bucket.
  // Keep original clean product images offline or in a private bucket when possible.
  const displayFile = await createDisplayImage(file);
  const filePath = `${Date.now()}-${displayFile.name}`;

  const { error } = await supabaseClient.storage.from(STORAGE_BUCKET).upload(filePath, displayFile, {
    cacheControl: "3600",
    contentType: displayFile.type,
    upsert: false,
  });

  if (error) throw error;

  const { data } = supabaseClient.storage.from(STORAGE_BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}

async function loadAdminProducts() {
  if (!isSupabaseConfigured || !supabaseClient) {
    adminProducts.innerHTML = '<p class="admin-empty">Add your Supabase URL and anon key in js/supabase-config.js.</p>';
    return;
  }

  adminProducts.innerHTML = '<p class="admin-empty">Loading products...</p>';

  const { data, error } = await supabaseClient
    .from("products")
    .select("id, name, category, price, description, image_url, stock_quantity, is_visible, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    adminProducts.innerHTML = '<p class="admin-empty">Could not load products.</p>';
    return;
  }

  productsCache = data || [];
  renderSummary();
  renderAdminProducts();
}

function renderSummary() {
  const total = productsCache.length;
  const visible = productsCache.filter((product) => product.is_visible).length;
  const hidden = productsCache.filter((product) => !product.is_visible).length;
  const lowStock = productsCache.filter(
    (product) => product.stock_quantity > 0 && product.stock_quantity <= 5
  ).length;
  const soldOut = productsCache.filter((product) => Number(product.stock_quantity || 0) === 0).length;

  const stats = [
    ["Total products", total],
    ["Visible", visible],
    ["Hidden", hidden],
    ["Low stock", lowStock],
    ["Sold out", soldOut],
  ];

  summaryGrid.innerHTML = stats
    .map(
      ([label, value]) => `
        <article class="summary-card">
          <span>${label}</span>
          <strong>${value}</strong>
        </article>
      `
    )
    .join("");
}

function renderAdminProducts() {
  if (!productsCache.length) {
    adminProducts.innerHTML = '<p class="admin-empty">No products yet. Add your first jewellery item.</p>';
    return;
  }

  adminProducts.innerHTML = productsCache
    .map((product) => {
      const status = getInventoryStatus(product);
      const image = product.image_url || FALLBACK_IMAGE;

      return `
        <article class="admin-product">
          <div class="product-image-wrap admin-image-wrap">
            <img
              src="${image}"
              alt="${product.name}"
              class="product-image"
              loading="lazy"
              draggable="false"
            />
          </div>
          <div class="admin-product-info">
            <div class="admin-product-title">
              <h3>${product.name}</h3>
              <span class="stock-badge ${status.className}">${status.label}</span>
            </div>
            <p>${product.category} | ${formatPrice(product.price)} | Stock: ${product.stock_quantity}</p>
            <p>${product.description || "No description yet."}</p>
            <label class="stock-editor">
              Quick stock
              <input type="number" min="0" step="1" value="${product.stock_quantity}" data-stock-input="${product.id}" />
            </label>
          </div>
          <div class="admin-actions">
            <button class="small-btn" type="button" data-edit-id="${product.id}">Edit</button>
            <button class="small-btn" type="button" data-toggle-id="${product.id}">
              ${product.is_visible ? "Hide" : "Show"}
            </button>
            <button class="small-btn danger" type="button" data-delete-id="${product.id}">Delete</button>
          </div>
        </article>
      `;
    })
    .join("");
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
  productForm.elements.id.value = product.id;
  productForm.elements.name.value = product.name;
  productForm.elements.category.value = product.category;
  productForm.elements.price.value = product.price;
  productForm.elements.description.value = product.description || "";
  productForm.elements.stock_quantity.value = product.stock_quantity;
  productForm.elements.image_url.value = product.image_url || "";
  productForm.elements.image_file.value = "";
  productForm.elements.is_visible.checked = product.is_visible;
  formTitle.textContent = "Edit Product";
  submitButton.textContent = "Update Product";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function saveProduct(event) {
  event.preventDefault();

  if (!isSupabaseConfigured || !supabaseClient) {
    showAdminMessage("Add your Supabase URL and anon key before saving products.", "error");
    return;
  }

  const editingId = productForm.elements.id.value;
  const file = productForm.elements.image_file.files[0];
  const manualImageUrl = productForm.elements.image_url.value.trim();

  try {
    showAdminMessage("Saving product...");
    const uploadedImageUrl = await uploadProductImage(file);
    const payload = productPayloadFromForm(uploadedImageUrl || manualImageUrl || null);

    const response = editingId
      ? await supabaseClient.from("products").update(payload).eq("id", editingId)
      : await supabaseClient.from("products").insert(payload);

    if (response.error) throw response.error;

    showAdminMessage(editingId ? "Product updated." : "Product added.", "success");
    resetForm();
    await loadAdminProducts();
  } catch (error) {
    console.error(error);
    showAdminMessage(error.message || "Could not save product.", "error");
  }
}

async function deleteProduct(id) {
  const product = productsCache.find((item) => item.id === id);
  if (!confirm(`Delete ${product?.name || "this product"}? This cannot be undone.`)) return;

  const { error } = await supabaseClient.from("products").delete().eq("id", id);
  if (error) {
    showAdminMessage(error.message, "error");
    return;
  }

  await loadAdminProducts();
}

async function toggleVisibility(id) {
  const product = productsCache.find((item) => item.id === id);
  if (!product) return;

  const { error } = await supabaseClient
    .from("products")
    .update({ is_visible: !product.is_visible })
    .eq("id", id);

  if (error) {
    showAdminMessage(error.message, "error");
    return;
  }

  await loadAdminProducts();
}

async function updateStock(id, quantity) {
  const { error } = await supabaseClient
    .from("products")
    .update({ stock_quantity: Number(quantity) })
    .eq("id", id);

  if (error) {
    showAdminMessage(error.message, "error");
    return;
  }

  await loadAdminProducts();
}

// These browser-side image protections are deterrents only.
// Visible browser images can still be captured, so keep original clean product images offline or private.
document.addEventListener("contextmenu", function (event) {
  if (event.target.closest(".product-image-wrap")) {
    event.preventDefault();
  }
});

document.addEventListener("dragstart", function (event) {
  if (event.target.closest(".product-image-wrap")) {
    event.preventDefault();
  }
});
productForm.addEventListener("submit", saveProduct);
resetFormButton.addEventListener("click", resetForm);

adminProducts.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-id]");
  const toggleButton = event.target.closest("[data-toggle-id]");
  const deleteButton = event.target.closest("[data-delete-id]");

  if (editButton) {
    const product = productsCache.find((item) => item.id === editButton.dataset.editId);
    if (product) fillFormForEdit(product);
  }

  if (toggleButton) toggleVisibility(toggleButton.dataset.toggleId);
  if (deleteButton) deleteProduct(deleteButton.dataset.deleteId);
});

adminProducts.addEventListener("change", (event) => {
  const stockInput = event.target.closest("[data-stock-input]");
  if (!stockInput) return;
  updateStock(stockInput.dataset.stockInput, stockInput.value);
});

loadAdminProducts();