const productGrid = document.querySelector("[data-product-grid]");
const filterList = document.querySelector("[data-filter-list]");
const filterPrev = document.querySelector("[data-filter-prev]");
const filterNext = document.querySelector("[data-filter-next]");
const navLinks = document.querySelector("[data-nav-links]");
const menuToggle = document.querySelector(".menu-toggle");
const footerWhatsApp = document.querySelector("[data-footer-whatsapp]");

// Replace this placeholder with the real business WhatsApp number, including country code.
const WHATSAPP_NUMBER = "26778244407";
const FALLBACK_IMAGE = "assets/images/products/classic-gold-necklace.svg";
const desktopMediaQuery = window.matchMedia("(min-width: 781px)");
let allProducts = [];
let activeCategory = "All";

function formatPrice(price) {
  return `P${Number(price || 0).toFixed(2).replace(/\.00$/, "")}`;
}

function getStockStatus(product) {
  const quantity = Number(product.stock_quantity || 0);

  if (quantity === 0) return { label: "Sold Out", className: "sold-out", canEnquire: false };
  if (quantity <= 5) return { label: "Low Stock", className: "low-stock", canEnquire: true };
  return { label: "In Stock", className: "in-stock", canEnquire: true };
}

function createWhatsAppLink(product, stockStatus) {
  const message = `Hello The Exclusive, I am interested in this product:

Product: ${product.name}
Category: ${product.category}
Price: ${formatPrice(product.price)}
Availability: ${stockStatus.label}
Image: ${product.image_url || FALLBACK_IMAGE}

Is it still available?`;

  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

function renderEmptyState(message) {
  productGrid.innerHTML = `<div class="catalog-message">${message}</div>`;
}

function renderProducts(category = "All") {
  const visibleProducts =
    category === "All" ? allProducts : allProducts.filter((product) => product.category === category);

  if (!visibleProducts.length) {
    renderEmptyState("No products found in this category yet.");
    return;
  }

  productGrid.innerHTML = visibleProducts
    .map((product) => {
      const stockStatus = getStockStatus(product);
      const imageUrl = product.image_url || FALLBACK_IMAGE;
      const enquiryMarkup = stockStatus.canEnquire
        ? `<a class="btn btn-card" href="${createWhatsAppLink(product, stockStatus)}" target="_blank" rel="noopener">Enquire on WhatsApp</a>`
        : `<button class="btn btn-card" type="button" disabled>Sold Out</button>`;

      return `
        <article class="product-card ${stockStatus.className === "sold-out" ? "is-sold-out" : ""}">
          <div class="product-image-wrap">
            <img
              src="${imageUrl}"
              alt="${product.name}"
              class="product-image"
              loading="lazy"
              draggable="false"
            />
            ${stockStatus.className === "sold-out" ? '<span class="sold-out-badge">Sold Out</span>' : ""}
          </div>
          <div class="product-content">
            <div class="product-topline">
              <span class="product-category">${product.category}</span>
              <span class="stock-badge ${stockStatus.className}">${stockStatus.label}</span>
            </div>
            <h3>${product.name}</h3>
            <p>${product.description || "Elegant jewellery selected by The Exclusive."}</p>
            <div class="product-meta">
              <strong>${formatPrice(product.price)}</strong>
              ${enquiryMarkup}
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

async function loadProducts() {
  if (!isSupabaseConfigured || !supabaseClient) {
    renderEmptyState("Connect Supabase in js/supabase-config.js to load your live catalogue.");
    return;
  }

  productGrid.innerHTML = '<div class="catalog-message">Loading jewellery collection...</div>';

  const { data, error } = await supabaseClient
    .from("products")
    .select("id, name, category, price, description, image_url, stock_quantity, is_visible, created_at")
    .eq("is_visible", true)
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    renderEmptyState("We could not load products right now. Please try again soon.");
    return;
  }

  allProducts = data || [];
  renderProducts(activeCategory);
}

function setActiveCategory(selectedButton) {
  document.querySelectorAll(".filter-btn").forEach((button) => {
    button.classList.toggle("active", button === selectedButton);
  });
}

function updateFilterArrows() {
  const maxScroll = filterList.scrollWidth - filterList.clientWidth;
  const hasOverflow = maxScroll > 2;

  filterPrev.disabled = !hasOverflow || filterList.scrollLeft <= 2;
  filterNext.disabled = !hasOverflow || filterList.scrollLeft >= maxScroll - 2;
}

function scrollFilters(direction) {
  const distance = Math.max(filterList.clientWidth * 0.75, 180);
  filterList.scrollBy({ left: direction * distance, behavior: "smooth" });
}

function closeMenu() {
  navLinks.classList.remove("open");
  document.body.classList.remove("menu-open");
  menuToggle.setAttribute("aria-expanded", "false");
}

function toggleMenu() {
  const isOpen = navLinks.classList.toggle("open");
  document.body.classList.toggle("menu-open", isOpen);
  menuToggle.setAttribute("aria-expanded", String(isOpen));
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
filterList.addEventListener("click", (event) => {
  const button = event.target.closest(".filter-btn");
  if (!button) return;

  activeCategory = button.dataset.category;
  setActiveCategory(button);
  renderProducts(activeCategory);
});

filterList.addEventListener("scroll", updateFilterArrows);
filterPrev.addEventListener("click", () => scrollFilters(-1));
filterNext.addEventListener("click", () => scrollFilters(1));
window.addEventListener("resize", updateFilterArrows);

menuToggle.addEventListener("click", toggleMenu);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
});

desktopMediaQuery.addEventListener("change", (event) => {
  if (event.matches) closeMenu();
});

footerWhatsApp.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  "Hello The Exclusive, I would like to enquire about your jewellery collection."
)}`;

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    const targetId = link.getAttribute("href");
    const target = document.querySelector(targetId);
    if (!target) return;

    event.preventDefault();
    closeMenu();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

loadProducts();
updateFilterArrows();