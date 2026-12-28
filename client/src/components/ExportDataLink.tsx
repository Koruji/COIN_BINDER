import { useState } from "react";
import { View } from "react-native";

import { getDataExport } from "@/api/export";
import { Message } from "@/components/Message";
import { SettingsLink } from "@/components/SettingsLink";
import { scaled, useScale } from "@/hooks/useScale";
import type { DataExport } from "@/types/export";
import { describeError, errorMessage } from "@/utils/errors";
import { saveJson } from "@/utils/saveJson";

const FILE_NAME = "coin-binder-donnees.json";

export function ExportDataLink() {
  const scale = useScale();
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

  return (
    <View style={{ gap: scaled(8, scale) }}>
      <SettingsLink
        title="Télécharger mes données"
        description={
          exporting ? "Préparation du fichier…" : "Profil, catégories et dépenses, en JSON"
        }
        onPress={exportData}
        disabled={exporting}
      />
      {error ? <Message text={error} /> : null}
    </View>
  );
}
