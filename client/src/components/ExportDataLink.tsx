import { View } from "react-native";

import { Message } from "@/components/Message";
import { SettingsLink } from "@/components/SettingsLink";
import { useDataExport } from "@/hooks/useDataExport";
import { scaled, useScale } from "@/hooks/useScale";

export function ExportDataLink() {
  const scale = useScale();
  const { exporting, error, exportData } = useDataExport();

  return (
    <View style={{ gap: scaled(8, scale) }}>
      <SettingsLink
        title="Télécharger mes données"
        description={
          exporting ? "Préparation du fichier…" : "Profil, catégories et dépenses, en JSON"
        }
        arrow="↓"
        onPress={exportData}
        disabled={exporting}
      />
      {error ? <Message text={error} /> : null}
    </View>
  );
}
