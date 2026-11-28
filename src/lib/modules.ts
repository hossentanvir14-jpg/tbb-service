/**
 * Portal modules switched off for the TBB Service Portal. Their pages, code and data are kept;
 * set a flag back to `true` to show the module again (menu, Home card, search and its page).
 */
export const MODULES = {
  upSellCampaign: false,
  pushSellCampaign: false,
  acneConsultancy: false,
  /** PKG Anti Acne Facewash training (a PKG product, not part of TBB). */
  pkgFacewashTraining: false,
} as const;
export type ModuleKey = keyof typeof MODULES;
export const moduleOn = (k: ModuleKey) => MODULES[k];
