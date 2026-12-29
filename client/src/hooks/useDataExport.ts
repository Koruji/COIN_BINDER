import { useState } from "react";

import { getDataExport } from "@/api/export";
import type { DataExport } from "@/types/export";
import { describeError, errorMessage } from "@/utils/errors";
import { saveJson } from "@/utils/saveJson";

const FILE_NAME = "coin-binder-donnees.json";

export function useDataExport() {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(): Promise<DataExport | null> {
    try {
      return await getDataExport();
    } catch (e) {
      setError(`Téléchargement impossible. ${errorMessage(describeError(e))}`);
      return null;
    }
  }

  async function save(data: DataExport) {
    try {
      await saveJson(FILE_NAME, JSON.stringify(data, null, 2));
    } catch {
      setError("Le fichier n’a pas pu être enregistré. Réessaie.");
    }
  }

  async function exportData() {
    if (exporting) return;
    setExporting(true);
    setError(null);
    const data = await load();
    if (data) await save(data);
    setExporting(false);
  }

  return { exporting, error, exportData };
}
