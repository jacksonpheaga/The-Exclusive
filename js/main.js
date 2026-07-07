const productGrid = document.querySelector("[data-product-grid]");
const filterList = document.querySelector("[data-filter-list]");
const filterPrev = document.querySelector("[data-filter-prev]");
const filterNext = document.querySelector("[data-filter-next]");
const navLinks = document.querySelector("[data-nav-links]");
const menuToggle = document.querySelector(".menu-toggle");
const footerWhatsApp = document.querySelector("[data-footer-whatsapp]");
const searchInput = document.querySelector("[data-product-search]");
const priceFilter = document.querySelector("[data-price-filter]");
const sortFilter = document.querySelector("[data-sort-filter]");
const availabilityFilter = document.querySelector("[data-availability-filter]");
const wishlistCountEls = document.querySelectorAll("[data-wishlist-count]");
const collectionGrid = document.querySelector("[data-collection-grid]");
const instagramGrid = document.querySelector("[data-instagram-grid]");
const recentSection = document.querySelector("[data-recent-section]");
const recentlyViewedEl = document.querySelector("[data-recently-viewed]");
const modal = document.querySelector("[data-product-modal]");
const modalStage = document.querySelector("[data-modal-stage]");
const modalThumbs = document.querySelector("[data-modal-thumbs]");
const modalInfo = document.querySelector("[data-modal-info]");
const relatedProducts = document.querySelector("[data-related-products]");
const schemaJson = document.querySelector("[data-schema-json]");
const featuredProductsEl = document.querySelector("[data-featured-products]");
const bestSellersEl = document.querySelector("[data-best-sellers]");
const newArrivalsEl = document.querySelector("[data-new-arrivals]");

// Replace this value if the business WhatsApp number changes. Use country code, no plus sign.
const WHATSAPP_NUMBER = "26778244407";
const FALLBACK_IMAGE = "assets/images/products/classic-gold-necklace.svg";
const WISHLIST_KEY = "the-exclusive-wishlist";
const RECENT_KEY = "the-exclusive-recently-viewed";
const desktopMediaQuery = window.matchMedia("(min-width: 781px)");
const isWishlistPage = document.body.hasAttribute("data-wishlist-page");
let allProducts = [];
let activeCategory = "All";
let activeCollection = "";
let activeSearch = "";
let activeProduct = null;
let activeGallery = [];
let activeImageIndex = 0;
let touchStartX = 0;

const collections = [
  ["Wedding Collection", "Pearls, crystals, and polished pieces for bridal moments.", "Wedding"],
  ["Luxury Collection", "Statement finishes selected for refined occasions.", "Luxury"],
  ["Everyday Collection", "Easy pieces that bring elegance into daily style.", "Everyday"],
  ["Gift Collection", "Thoughtful jewellery and accessories for memorable gifting.", "Gift"],
  ["Trending Collection", "Fresh favourites and customer-loved arrivals.", "Trending"],
];

const instagramPosts = [
  ["assets/images/products/gold-pearl-earrings.svg", "Gold pearl earrings styling"],
  ["assets/images/products/classic-gold-necklace.svg", "Layered necklace inspiration"],
  ["assets/images/products/bridal-pearl-set.svg", "Bridal pearl set"],
  ["assets/images/products/gold-evening-set.svg", "Evening jewellery set"],
  ["assets/images/products/rose-gold-tennis-bracelet.svg", "Rose gold bracelet"],
  ["assets/images/products/elegant-ring-set.svg", "Ring stack inspiration"],
];

function getStoredIds(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
}

function setStoredIds(key, ids) {
  localStorage.setItem(key, JSON.stringify([...new Set(ids)]));
}

function formatPrice(price) {
  return `P${Number(price || 0).toFixed(2).replace(/\.00$/, "")}`;
}

function normalizeText(value) {
  return String(value || "").toLowerCase().trim();
}

function getStockStatus(product) {
  const quantity = Number(product.stock_quantity || 0);
  if (quantity === 0) return { label: "Sold Out", className: "sold-out", canEnquire: false };
  if (quantity <= 5) return { label: "Low Stock", className: "low-stock", canEnquire: true };
  return { label: "In Stock", className: "in-stock", canEnquire: true };
}

function getProductImages(product) {
  return [
    product.image_url,
    product.gallery_image_1,
    product.gallery_image_2,
    product.gallery_image_3,
    product.gallery_image_4,
  ].filter(Boolean).length
    ? [product.image_url, product.gallery_image_1, product.gallery_image_2, product.gallery_image_3, product.gallery_image_4].filter(Boolean)
    : [FALLBACK_IMAGE];
}

function getRating(product) {
  return Number(product.average_rating || product.rating || 0);
}

function getReviewCount(product) {
  return Number(product.review_count || 0);
}

function getBadges(product) {
  return [
    product.is_new ? "New Arrival" : "",
    product.is_best_seller ? "Best Seller" : "",
    product.is_limited ? "Limited Edition" : "",
    product.is_sale ? "Sale" : "",
  ].filter(Boolean);
}

function getProductUrl(product) {
  return `product.html?id=${encodeURIComponent(product.id)}`;
}

function createWhatsAppMessage(product, stockStatus) {
  const basePath = location.pathname.replace(/[^/]*$/, "");
  return `Hello The Exclusive, I am interested in this product:\n\nProduct: ${product.name}\nCategory: ${product.category}\nPrice: ${formatPrice(product.price)}\nAvailability: ${stockStatus.label}\nLink: ${location.origin}${basePath}${getProductUrl(product)}\nImage: ${getProductImages(product)[0]}\n\nIs it still available?`;
}

function createWhatsAppLink(product, stockStatus) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(createWhatsAppMessage(product, stockStatus))}`;
}

function escapeAttr(value) {
  return String(value || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function createWhatsAppAttrs(product, stockStatus) {
  return `href="${createWhatsAppLink(product, stockStatus)}" data-whatsapp-enquiry data-product-id="${product.id}" data-product-name="${escapeAttr(product.name)}" data-message="${escapeAttr(createWhatsAppMessage(product, stockStatus))}" target="_blank" rel="noopener"`;
}

function updateWishlistCount() {
  const count = getStoredIds(WISHLIST_KEY).length;
  wishlistCountEls.forEach((el) => (el.textContent = String(count)));
}

function toggleWishlist(productId) {
  const ids = getStoredIds(WISHLIST_KEY);
  const next = ids.includes(productId) ? ids.filter((id) => id !== productId) : [...ids, productId];
  setStoredIds(WISHLIST_KEY, next);
  updateWishlistCount();
  renderProducts();
}

function rememberProduct(productId) {
  const ids = getStoredIds(RECENT_KEY).filter((id) => id !== productId);
  setStoredIds(RECENT_KEY, [productId, ...ids].slice(0, 6));
  renderRecentlyViewed();
}

function productMatchesCollection(product, collection) {
  if (!collection) return true;
  const haystack = normalizeText(`${product.name} ${product.category} ${product.description} ${product.collection || ""}`);
  const key = normalizeText(collection.replace(" Collection", ""));
  if (key === "trending") return product.is_best_seller || product.is_new || haystack.includes("trending");
  return haystack.includes(key);
}

function getFilteredProducts() {
  let products = [...allProducts];

  if (isWishlistPage) {
    const wishlistIds = getStoredIds(WISHLIST_KEY);
    products = products.filter((product) => wishlistIds.includes(product.id));
  }

  products = products.filter((product) => {
    const stock = getStockStatus(product);
    const searchable = normalizeText(`${product.name} ${product.category} ${product.description}`);
    const price = Number(product.price || 0);
    const [min, max] = (priceFilter?.value || "all").split("-").map(Number);
    const priceMatches = !priceFilter || priceFilter.value === "all" || (price >= min && price <= max);
    const availability = availabilityFilter?.value || "all";
    const availabilityMatches =
      availability === "all" ||
      (availability === "available" && stock.canEnquire) ||
      (availability === "low-stock" && stock.className === "low-stock") ||
      (availability === "sold-out" && stock.className === "sold-out");

    return (
      (activeCategory === "All" || product.category === activeCategory) &&
      productMatchesCollection(product, activeCollection) &&
      (!activeSearch || searchable.includes(activeSearch)) &&
      priceMatches &&
      availabilityMatches
    );
  });

  const sortValue = sortFilter?.value || "newest";
  products.sort((a, b) => {
    if (sortValue === "oldest") return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    if (sortValue === "highest-price") return Number(b.price || 0) - Number(a.price || 0);
    if (sortValue === "lowest-price") return Number(a.price || 0) - Number(b.price || 0);
    if (sortValue === "best-rated") return getRating(b) - getRating(a);
    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
  });

  return products;
}

function renderEmptyState(message) {
  productGrid.innerHTML = `<div class="catalog-message">${message}</div>`;
}

function renderProducts() {
  const visibleProducts = getFilteredProducts();
  if (!visibleProducts.length) {
    renderEmptyState(isWishlistPage ? "Your wishlist is empty." : "No products found. Try adjusting your filters.");
    return;
  }

  const wishlistIds = getStoredIds(WISHLIST_KEY);
  productGrid.innerHTML = visibleProducts
    .map((product, index) => {
      const stockStatus = getStockStatus(product);
      const imageUrl = getProductImages(product)[0];
      const isFavourited = wishlistIds.includes(product.id);
      const badges = getBadges(product)
        .map((badge) => `<span class="premium-badge">${badge}</span>`)
        .join("");
      const enquiryMarkup = stockStatus.canEnquire
        ? `<a class="btn btn-card" ${createWhatsAppAttrs(product, stockStatus)}>Enquire on WhatsApp</a>`
        : `<button class="btn btn-card" type="button" disabled>Sold Out</button>`;

      return `
        <article class="product-card fade-up ${stockStatus.className === "sold-out" ? "is-sold-out" : ""}" style="--stagger:${index}">
          <button class="wishlist-btn ${isFavourited ? "active" : ""}" type="button" data-wishlist-id="${product.id}" aria-label="${isFavourited ? "Remove from" : "Add to"} wishlist">&hearts;</button>
          <a class="product-open" href="${getProductUrl(product)}" aria-label="View ${product.name}">
            <div class="product-image-wrap">
              <img src="${imageUrl}" alt="${product.name}" class="product-image" loading="lazy" draggable="false" />
              ${stockStatus.className === "sold-out" ? '<span class="sold-out-badge">Sold Out</span>' : ""}
            </div>
          </a>
          <div class="product-content">
            <div class="product-topline">
              <span class="product-category">${product.category}</span>
              <span class="stock-badge ${stockStatus.className}">${stockStatus.label}</span>
            </div>
            <div class="badge-row">${badges}</div>
            <h3>${product.name}</h3>
            <p>${product.description || "Elegant jewellery selected by The Exclusive."}</p>
            <div class="rating-line">${getRating(product) ? `&#9733; ${getRating(product).toFixed(1)} (${getReviewCount(product)})` : "No reviews yet"}</div>
            <div class="product-meta"><strong>${formatPrice(product.price)}</strong>${enquiryMarkup}</div>
          </div>
        </article>`;
    })
    .join("");

  observeFadeUps();
}

async function loadProducts() {
  if (!isSupabaseConfigured || !supabaseClient) {
    renderEmptyState("Connect Supabase in js/supabase-config.js to load your live catalogue.");
    return;
  }

  productGrid.innerHTML = '<div class="catalog-message">Loading jewellery collection...</div>';
  const { data, error } = await supabaseClient.from("products").select("*").eq("is_visible", true).order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    renderEmptyState("We could not load products right now. Please try again soon.");
    return;
  }

  allProducts = data || [];
  renderProducts();
  renderRecentlyViewed();
  injectSeoSchema();
}


function renderProductRail(container, products, emptyMessage) {
  if (!container) return;
  const visible = products.slice(0, 6);
  container.innerHTML = visible.length
    ? visible.map((product) => `<a class="mini-product" href="${getProductUrl(product)}"><img src="${getProductImages(product)[0]}" alt="${product.name}" loading="lazy" /><span>${product.name}</span><strong>${formatPrice(product.price)}</strong></a>`).join("")
    : `<div class="catalog-message">${emptyMessage}</div>`;
}

function renderHomepageRails() {
  const newest = [...allProducts].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  renderProductRail(featuredProductsEl, allProducts.filter((product) => product.is_featured), "Mark products as Featured in admin to show them here.");
  renderProductRail(bestSellersEl, allProducts.filter((product) => product.is_best_seller), "Mark products as Best Seller in admin to show them here.");
  renderProductRail(newArrivalsEl, allProducts.filter((product) => product.is_new).concat(newest).filter((product, index, list) => list.findIndex((item) => item.id === product.id) === index), "New arrivals will appear here.");
}
function renderCollections() {
  if (!collectionGrid) return;
  collectionGrid.innerHTML = collections
    .map(([title, description, key], index) => `
      <article class="collection-card fade-up" style="--stagger:${index}">
        <img src="${instagramPosts[index % instagramPosts.length][0]}" alt="${title}" loading="lazy" />
        <div><h3>${title}</h3><p>${description}</p><a class="btn btn-secondary" href="collection.html?collection=${encodeURIComponent(key)}">Explore</a></div>
      </article>`)
    .join("");
}

function renderInstagram() {
  if (!instagramGrid) return;
  instagramGrid.innerHTML = instagramPosts
    .map(([image, alt]) => `<a href="https://www.instagram.com/" target="_blank" rel="noopener"><img src="${image}" alt="${alt}" loading="lazy" /></a>`)
    .join("");
}

function renderRecentlyViewed() {
  if (!recentlyViewedEl || !recentSection) return;
  const products = getStoredIds(RECENT_KEY).map((id) => allProducts.find((product) => product.id === id)).filter(Boolean);
  recentSection.hidden = products.length === 0;
  recentlyViewedEl.innerHTML = products
    .map((product) => `<button class="mini-product" type="button" data-product-id="${product.id}"><img src="${getProductImages(product)[0]}" alt="${product.name}" loading="lazy" /><span>${product.name}</span></button>`)
    .join("");
}

function openProductModal(productId) {
  const product = allProducts.find((item) => item.id === productId);
  if (!product || !modal) return;
  activeProduct = product;
  activeGallery = getProductImages(product);
  activeImageIndex = 0;
  rememberProduct(productId);
  renderModal();
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("menu-open");
  document.title = `${product.name} | The Exclusive`;
}

function renderModal() {
  const stockStatus = getStockStatus(activeProduct);
  const image = activeGallery[activeImageIndex];
  modalStage.innerHTML = `<img src="${image}" alt="${activeProduct.name}" draggable="false" data-zoom-image />`;
  modalThumbs.innerHTML = activeGallery
    .map((src, index) => `<button class="${index === activeImageIndex ? "active" : ""}" type="button" data-thumb-index="${index}"><img src="${src}" alt="${activeProduct.name} view ${index + 1}" /></button>`)
    .join("");
  modalInfo.innerHTML = `<p class="eyebrow">${activeProduct.category}</p><h2>${activeProduct.name}</h2><p>${activeProduct.description || "Elegant jewellery selected by The Exclusive."}</p><div class="rating-line">${getRating(activeProduct) ? `&#9733; ${getRating(activeProduct).toFixed(1)} (${getReviewCount(activeProduct)} reviews)` : "No reviews yet"}</div><strong>${formatPrice(activeProduct.price)}</strong><a class="btn btn-primary" ${stockStatus.canEnquire ? createWhatsAppAttrs(activeProduct, stockStatus) : "aria-disabled='true'"}>${stockStatus.canEnquire ? "Enquire on WhatsApp" : "Sold Out"}</a><a class="text-link" href="${getProductUrl(activeProduct)}">Open full product page</a>`;
  const related = allProducts.filter((product) => product.category === activeProduct.category && product.id !== activeProduct.id).slice(0, 3);
  relatedProducts.innerHTML = related.length ? `<h3>You may also like</h3><div class="mini-product-row">${related.map((product) => `<button class="mini-product" type="button" data-product-id="${product.id}"><img src="${getProductImages(product)[0]}" alt="${product.name}" /><span>${product.name}</span></button>`).join("")}</div>` : "";
}

function closeProductModal() {
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("menu-open");
  document.title = isWishlistPage ? "Wishlist | The Exclusive" : "The Exclusive | Elegant Jewellery";
}

function moveModalImage(direction) {
  if (!activeGallery.length) return;
  activeImageIndex = (activeImageIndex + direction + activeGallery.length) % activeGallery.length;
  renderModal();
}

function injectSeoSchema() {
  if (!schemaJson) return;
  const products = allProducts.slice(0, 12).map((product) => ({
    "@type": "Product",
    name: product.name,
    category: product.category,
    description: product.description,
    image: getProductImages(product),
    offers: { "@type": "Offer", priceCurrency: "BWP", price: Number(product.price || 0), availability: Number(product.stock_quantity || 0) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  }));
  schemaJson.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": [{ "@type": "WebSite", name: "The Exclusive", url: location.origin + location.pathname }, { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: location.origin + "/" }] }, ...products] });
}

function observeFadeUps() {
  const items = document.querySelectorAll(".fade-up");
  if (!("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("visible"));
    return;
  }
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => entry.isIntersecting && entry.target.classList.add("visible")), { threshold: 0.15 });
  items.forEach((item) => observer.observe(item));
}

function setActiveCategory(selectedButton) {
  document.querySelectorAll(".filter-btn").forEach((button) => button.classList.toggle("active", button === selectedButton));
}

function updateFilterArrows() {
  if (!filterList || !filterPrev || !filterNext) return;
  const maxScroll = filterList.scrollWidth - filterList.clientWidth;
  const hasOverflow = maxScroll > 2;
  filterPrev.disabled = !hasOverflow || filterList.scrollLeft <= 2;
  filterNext.disabled = !hasOverflow || filterList.scrollLeft >= maxScroll - 2;
}

function closeMenu() {
  navLinks?.classList.remove("open");
  document.body.classList.remove("menu-open");
  menuToggle?.setAttribute("aria-expanded", "false");
}

async function trackWhatsAppEnquiry(link) {
  const record = {
    product_id: link.dataset.productId || null,
    product_name: link.dataset.productName || null,
    message: link.dataset.message || link.href,
    source: "whatsapp",
  };
  if (isSupabaseConfigured && supabaseClient && record.product_id) {
    const { error } = await supabaseClient.from("enquiries").insert(record);
    if (error) console.warn("Could not track WhatsApp enquiry", error);
  }
}

document.addEventListener("click", async (event) => {
  const link = event.target.closest("[data-whatsapp-enquiry]");
  if (!link) return;
  event.preventDefault();
  await trackWhatsAppEnquiry(link);
  window.open(link.href, link.target || "_blank", "noopener");
});
// These browser-side image protections are deterrents only. Visible browser images can still be captured.
document.addEventListener("contextmenu", (event) => event.target.closest(".product-image-wrap") && event.preventDefault());
document.addEventListener("dragstart", (event) => event.target.closest(".product-image-wrap") && event.preventDefault());

productGrid?.addEventListener("click", (event) => {
  const wishButton = event.target.closest("[data-wishlist-id]");
  const productButton = event.target.closest("[data-product-id]");
  if (wishButton) return toggleWishlist(wishButton.dataset.wishlistId);
  if (productButton) openProductModal(productButton.dataset.productId);
});

recentlyViewedEl?.addEventListener("click", (event) => event.target.closest("[data-product-id]") && openProductModal(event.target.closest("[data-product-id]").dataset.productId));
relatedProducts?.addEventListener("click", (event) => event.target.closest("[data-product-id]") && openProductModal(event.target.closest("[data-product-id]").dataset.productId));
collectionGrid?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-collection]");
  if (!button) return;
  activeCollection = button.dataset.collection;
  document.querySelector("#products")?.scrollIntoView({ behavior: "smooth" });
  renderProducts();
});

filterList?.addEventListener("click", (event) => {
  const button = event.target.closest(".filter-btn");
  if (!button) return;
  activeCategory = button.dataset.category;
  activeCollection = "";
  setActiveCategory(button);
  renderProducts();
});
filterList?.addEventListener("scroll", updateFilterArrows);
filterPrev?.addEventListener("click", () => filterList.scrollBy({ left: -Math.max(filterList.clientWidth * 0.75, 180), behavior: "smooth" }));
filterNext?.addEventListener("click", () => filterList.scrollBy({ left: Math.max(filterList.clientWidth * 0.75, 180), behavior: "smooth" }));
window.addEventListener("resize", updateFilterArrows);
searchInput?.addEventListener("input", () => { activeSearch = normalizeText(searchInput.value); renderProducts(); });
[priceFilter, sortFilter, availabilityFilter].forEach((filter) => filter?.addEventListener("change", renderProducts));
menuToggle?.addEventListener("click", () => {
  const isOpen = navLinks.classList.toggle("open");
  document.body.classList.toggle("menu-open", isOpen);
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeProductModal();
  if (modal?.classList.contains("open") && event.key === "ArrowRight") moveModalImage(1);
  if (modal?.classList.contains("open") && event.key === "ArrowLeft") moveModalImage(-1);
});
desktopMediaQuery.addEventListener("change", (event) => event.matches && closeMenu());
modal?.addEventListener("click", (event) => {
  if (event.target.closest("[data-close-modal]")) closeProductModal();
  const thumb = event.target.closest("[data-thumb-index]");
  if (thumb) { activeImageIndex = Number(thumb.dataset.thumbIndex); renderModal(); }
  if (event.target.closest("[data-modal-next]")) moveModalImage(1);
  if (event.target.closest("[data-modal-prev]")) moveModalImage(-1);
});
modalStage?.addEventListener("dblclick", () => modalStage.classList.toggle("zoomed"));
modalStage?.addEventListener("touchstart", (event) => { touchStartX = event.touches[0].clientX; }, { passive: true });
modalStage?.addEventListener("touchend", (event) => {
  const delta = event.changedTouches[0].clientX - touchStartX;
  if (Math.abs(delta) > 40) moveModalImage(delta < 0 ? 1 : -1);
});

document.querySelectorAll('a[href^="#"]').forEach((link) => link.addEventListener("click", (event) => {
  const target = document.querySelector(link.getAttribute("href"));
  if (!target) return;
  event.preventDefault();
  closeMenu();
  target.scrollIntoView({ behavior: "smooth", block: "start" });
}));

footerWhatsApp && (footerWhatsApp.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello The Exclusive, I would like to enquire about your jewellery collection.")}`);
renderCollections();
renderInstagram();
updateWishlistCount();
loadProducts();
updateFilterArrows();