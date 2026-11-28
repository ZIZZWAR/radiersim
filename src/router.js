export const ROUTES = [
  {
    path: "/calculate",
    id: "page-calculate",
    title: "Calcul analytique",
    description:
      "Vérifier les entrées et lancer le calcul élastique du projet.",
  },
  {
    path: "/",
    id: "page-home",
    title: "Tableau de bord",
    description: "",
  },
  {
    path: "/soil",
    id: "page-soil",
    title: "Étude géotechnique",
    description: "",
  },
  {
    path: "/geometry",
    id: "page-geometry",
    title: "Géométrie du radier",
    description: "",
  },
  {
    path: "/loads",
    id: "page-loads",
    title: "Chargements",
    description: "",
  },
  {
    path: "/results",
    id: "page-results",
    title: "Calcul et résultats",
    description: "",
  },
  {
    path: "/materials",
    id: "page-materials",
    title: "Bibliothèque des sols",
    description:
      "Un catalogue sourcé pour préparer les données de votre étude.",
  },
  {
    path: "/report",
    id: "page-report",
    title: "Note de calcul",
    description:
      "Entrées, hypothèses, résultats et références dans une note imprimable.",
  },
];
export function createRouter(onNavigate) {
  function render({ focus = false } = {}) {
    const path = location.pathname.replace(/\/+$/, "") || "/";
    const route = ROUTES.find((r) => r.path === path) || {
      path,
      id: "page-not-found",
      title: "Page introuvable",
      description:
        "Cette adresse ne correspond pas à une page de l’application.",
    };
    document
      .querySelectorAll(".route-page")
      .forEach((page) => (page.hidden = page.id !== route.id));
    document
      .querySelectorAll(".navigation-rail [data-route]")
      .forEach((link) => {
        const active = link.getAttribute("href") === path;
        link.classList.toggle("active", active);
        if (active) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    document.title = route.title + " — Radier Géotech";
    document.getElementById("pageTitle").textContent = route.title;
    document.getElementById("pageDescription").textContent = route.description;
    document.getElementById("routeBreadcrumb").textContent = route.title;
    document.body.dataset.route = path;
    onNavigate(route);
    if (focus) {
      window.scrollTo({ top: 0, behavior: "instant" });
      document.getElementById("pageTitle").focus({ preventScroll: true });
    }
  }
  function navigate(path, { replace = false, focus = true } = {}) {
    if (location.pathname !== path) {
      history[replace ? "replaceState" : "pushState"]({}, "", path);
    }
    render({ focus });
  }
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-route]");
    if (
      !link ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      link.target === "_blank"
    )
      return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return;
    event.preventDefault();
    navigate(url.pathname);
  });
  window.addEventListener("popstate", () => render({ focus: true }));
  render();
  return { navigate };
}
