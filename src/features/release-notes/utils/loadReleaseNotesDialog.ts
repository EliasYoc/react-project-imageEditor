/**
 * El diálogo y la lista de novedades van en su propio archivo de JavaScript:
 * el inicio no los descarga hasta que se abren.
 */
export const loadReleaseNotesDialog = () =>
  import("../components/ReleaseNotesDialog/ReleaseNotesDialog");
