import { loadResultants } from "./loading.js";
import { geometryOf } from "./geometry.js";
export function validate(p, loads, d) {
  const errors = [];
  for (const [key, min, max] of [
    ["Es", 0.001, 1000000],
    ["H", 0.001, 1000000],
    ["Eb", 0.001, 1000000],
    ["alpha", 0.000001, 1000000],
  ])
    if (Number.isFinite(p[key]) && (p[key] < min || p[key] > max))
      errors.push(`${key} : limites numériques de saisie ${min} à ${max}.`);
  for (const [key, label] of [
    ["Es", "Es"],
    ["H", "H"],
    ["Eb", "Eb"],
    ["alpha", "α"],
  ])
    if (!Number.isFinite(p[key]) || p[key] <= 0)
      errors.push(`${label} doit être un nombre strictement positif.`);
  for (const [key, label] of [
    ["nu", "νs"],
    ["nub", "ν béton"],
  ])
    if (!Number.isFinite(p[key]) || p[key] < 0 || p[key] >= 0.5)
      errors.push(`${label} doit être compris entre 0 inclus et 0,50 exclu.`);
  if (d !== Infinity && (!Number.isFinite(d) || d < 0 || d > 10))
    errors.push("Épaisseur du radier : saisir de 0 à 10 m, ou choisir Rigide.");
  for (const id of geometryOf(p).ids)
    if (!Number.isFinite(loads[id]) || loads[id] < 0 || loads[id] > 1e12)
      errors.push(
        `Charge ${id} : saisir un nombre positif ou nul en kN. Maximum numérique : 10¹² kN. Les tractions ne sont pas prises en charge.`,
      );
  for (const k of ["gamma", "c", "phi", "Su", "Vs", "N60", "IP", "w"])
    if (
      p[k] !== null &&
      p[k] !== undefined &&
      (!Number.isFinite(p[k]) || p[k] < 0 || (k === "phi" && p[k] >= 90))
    )
      errors.push(
        `Paramètre ${k} : valeur invalide${k === "phi" ? " (0 ≤ φ′ < 90°)" : ""}.`,
      );
  return errors;
}
export function modelWarnings(p, loads, site, uniform = false) {
  const w = [
    "Outil d’étude préliminaire : validation géotechnique nécessaire pour tout projet réel.",
    "Gazetas : impédances de demi-espace homogène ; H n’intervient pas dans le plan rigide. Aucune correction de couche finie n’est inventée.",
    "Interpolation et cisaillement : estimations exploratoires héritées, sans validation générale. Le seuil de 90 % n’est pas un critère réglementaire de diaphragme.",
  ];
  if (site === "S5")
    w.push(
      "S5 : étude géotechnique spécifique indispensable. Le modèle élastique ne traite ni liquéfaction, ni affaissement, ni sols organiques.",
    );
  const g = geometryOf(p);
  if (p.H < Math.min(g.B, g.L))
    w.push(
      "Couche mince par rapport à la largeur : comparaison souple/rigide de domaines différents, interpolation particulièrement incertaine.",
    );
  const r = loadResultants(loads, uniform, g);
  if (r.total && (6 * Math.abs(r.ex)) / g.B + (6 * Math.abs(r.ey)) / g.L > 1)
    w.push(
      "Résultante hors noyau central : contact intégral incertain. Un calcul de contact unilatéral est nécessaire ; le plan rigide affiché est une extrapolation linéaire.",
    );
  if (!r.total)
    w.push("Chargement nul : la position de la résultante est indéterminée.");
  if (Math.max(g.B, g.L) / Math.min(g.B, g.L) > 5)
    w.push(
      "Radier très allongé (rapport > 5) : extrapolation des formules simplifiées, validation spécialisée nécessaire.",
    );
  if (dimensionlessStrain(p, r, g) > 0.01)
    w.push(
      "Rapport pression moyenne / Es supérieur à 1 % : hypothèse de petites déformations à vérifier. La capacité numérique ne vaut pas justification de portance.",
    );
  w.push(
    "La portance, les tassements admissibles et les combinaisons de charges ne sont pas vérifiés ; aucune charge n’est déclarée admissible. Poids propre non ajouté automatiquement.",
  );
  if (Math.abs(g.B - g.L) < 1e-8 * Math.max(g.B, g.L))
    w.push(
      "Radier carré : les deux expressions approchées de rocking donnent des coefficients 3 et 2,9. Cet écart d’approximation est conservé et n’est pas une anisotropie démontrée du sol.",
    );
  return w;
}

const dimensionlessStrain = (p, r, g) => r.total / g.area / (p.Es * 1000);
