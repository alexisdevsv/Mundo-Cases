// ==========================================
// TECHBUSINESS - MUNDO CASES
// PANEL ADMINISTRATIVO
// ==========================================

const SUPABASE_URL = "https://neuasqcbdmdlhudkltfr.supabase.co";
const SUPABASE_KEY = "sb_publishable_Qw6BhcuSJEyNg84mkxMvow_OdcL4aUp";

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

let currentUser = null;
let currentMember = null;
let businessId = null;
let products = [];

const loginScreen = document.getElementById("loginScreen");
const adminScreen = document.getElementById("adminScreen");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const productModal = document.getElementById("productModal");
const productForm = document.getElementById("productForm");
const formMessage = document.getElementById("formMessage");

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function money(value) {
    return new Intl.NumberFormat("es-SV", {
        style: "currency",
        currency: "USD"
    }).format(Number(value));
}

function showLogin(message = "") {
    adminScreen.hidden = true;
    loginScreen.hidden = false;
    loginMessage.textContent = message;
}

function showAdmin() {
    loginScreen.hidden = true;
    adminScreen.hidden = false;
}

async function initialize() {
    const { data: sessionData } = await db.auth.getSession();

    if (sessionData.session) {
        currentUser = sessionData.session.user;
        await verifyMember();
    } else {
        showLogin();
    }

    db.auth.onAuthStateChange((_event, session) => {
        if (!session) {
            currentUser = null;
            currentMember = null;
            showLogin();
        }
    });
}

loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    loginMessage.textContent = "Verificando acceso...";

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const { data, error } = await db.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        loginMessage.textContent = "No se pudo iniciar sesión. Revisa tus datos.";
        return;
    }

    currentUser = data.user;
    await verifyMember();
});

async function verifyMember() {
    const { data: business, error: businessError } = await db
        .from("negocios")
        .select("id")
        .eq("nombre", "Mundo Cases")
        .single();

    if (businessError || !business) {
        await db.auth.signOut();
        showLogin("No se encontró el establecimiento.");
        return;
    }

    businessId = business.id;

    const { data: member, error: memberError } = await db
        .from("miembros")
        .select("nombre,rol,activo,permisos")
        .eq("negocio_id", businessId)
        .eq("usuario_id", currentUser.id)
        .maybeSingle();

    if (memberError || !member || !member.activo) {
        await db.auth.signOut();
        showLogin("Tu cuenta no está autorizada para administrar Mundo Cases.");
        return;
    }

    currentMember = member;

    document.getElementById("userName").textContent =
        member.nombre || "Usuario";

    document.getElementById("userRole").textContent =
        member.rol === "propietario" ? "Propietario" : "Empleado";

    showAdmin();
    await loadProducts();
}

async function loadProducts() {
    const { data, error } = await db
        .from("productos")
        .select("*")
        .eq("negocio_id", businessId)
        .order("creado_en", { ascending: false });

    if (error) {
        console.error(error);
        document.getElementById("productsTable").innerHTML =
            `<tr><td colspan="7">Error al cargar los productos.</td></tr>`;
        return;
    }

    products = data || [];
    updateStats();
    renderTable();
}

function updateStats() {
    document.getElementById("totalProducts").textContent =
        products.length;

    document.getElementById("publishedProducts").textContent =
        products.filter(product => product.publicado).length;

    document.getElementById("soldProducts").textContent =
        products.filter(product => product.disponibilidad === "Agotado").length;
}

function renderTable() {
    const search = document.getElementById("adminSearch")
        .value.toLowerCase().trim();

    const filtered = products.filter(product => {
        const text = [
            product.codigo,
            product.nombre,
            product.categoria,
            product.marca,
            product.modelo
        ].join(" ").toLowerCase();

        return text.includes(search);
    });

    const tbody = document.getElementById("productsTable");

    if (!filtered.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7">
                    ${products.length ? "No hay coincidencias." : "Todavía no hay productos registrados."}
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filtered.map(product => `
        <tr>
            <td>${escapeHTML(product.codigo || "—")}</td>
            <td>${escapeHTML(product.nombre)}</td>
            <td>${escapeHTML(product.categoria)}</td>
            <td>${money(product.precio)}</td>
            <td>
                <span class="status ${product.disponibilidad === "Agotado" ? "off" : ""}">
                    ${escapeHTML(product.disponibilidad)}
                </span>
            </td>
            <td>
                <span class="status ${product.publicado ? "" : "off"}">
                    ${product.publicado ? "Publicado" : "Oculto"}
                </span>
            </td>
            <td>
                <button class="action-button"
                    data-action="edit" data-id="${product.id}">
                    Editar
                </button>
                <button class="action-button delete"
                    data-action="delete" data-id="${product.id}">
                    Eliminar
                </button>
            </td>
        </tr>
    `).join("");
}

function openModal(product = null) {
    productForm.reset();
    formMessage.textContent = "";

    document.getElementById("productId").value = product?.id || "";
    document.getElementById("modalTitle").textContent =
        product ? "Editar producto" : "Nuevo producto";

    document.getElementById("productName").value = product?.nombre || "";
    document.getElementById("productCategory").value = product?.categoria || "";
    document.getElementById("productBrand").value = product?.marca || "";
    document.getElementById("productModel").value = product?.modelo || "";
    document.getElementById("productPrice").value = product?.precio ?? "";
    document.getElementById("productDescription").value =
        product?.descripcion || "";

    document.getElementById("productAvailability").value =
        product?.disponibilidad || "Disponible";

    document.getElementById("productPublished").value =
        String(product?.publicado ?? true);

    productModal.hidden = false;
}

function closeModal() {
    productModal.hidden = true;
}

document.getElementById("newProductButton")
    .addEventListener("click", () => openModal());

document.getElementById("closeModal")
    .addEventListener("click", closeModal);

document.getElementById("cancelModal")
    .addEventListener("click", closeModal);

document.getElementById("adminSearch")
    .addEventListener("input", renderTable);

document.getElementById("productsTable")
    .addEventListener("click", async event => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const id = Number(button.dataset.id);
        const action = button.dataset.action;
        const product = products.find(item => item.id === id);

        if (!product) return;

        if (action === "edit") {
            openModal(product);
        }

        if (action === "delete") {
            const confirmed = confirm(
                `¿Seguro que deseas eliminar "${product.nombre}"?`
            );

            if (!confirmed) return;

            const { error } = await db
                .from("productos")
                .delete()
                .eq("id", id)
                .eq("negocio_id", businessId);

            if (error) {
                alert("No se pudo eliminar el producto.");
                console.error(error);
                return;
            }

            await loadProducts();
        }
    });

productForm.addEventListener("submit", async event => {
    event.preventDefault();
    formMessage.textContent = "Guardando producto...";

    const id = document.getElementById("productId").value;

    const productData = {
        negocio_id: businessId,
        nombre: document.getElementById("productName").value.trim(),
        categoria: document.getElementById("productCategory").value.trim(),
        marca: document.getElementById("productBrand").value.trim() || null,
        modelo: document.getElementById("productModel").value.trim() || null,
        descripcion: document.getElementById("productDescription").value.trim() || null,
        precio: Number(document.getElementById("productPrice").value),
        disponibilidad: document.getElementById("productAvailability").value,
        publicado: document.getElementById("productPublished").value === "true"
    };

    let result;

    if (id) {
        result = await db
            .from("productos")
            .update(productData)
            .eq("id", Number(id))
            .eq("negocio_id", businessId);
    } else {
        productData.creado_por = currentUser.id;

        result = await db
            .from("productos")
            .insert(productData);
    }

    if (result.error) {
        console.error(result.error);
        formMessage.textContent =
            "No se pudo guardar. Revisa la conexión y los permisos.";
        return;
    }

    closeModal();
    await loadProducts();
});

document.getElementById("logoutButton")
    .addEventListener("click", async () => {
        await db.auth.signOut();
        currentUser = null;
        currentMember = null;
        showLogin();
    });

initialize();