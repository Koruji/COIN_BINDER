import { BlurTargetView } from "expo-blur";
import { ComponentRef, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BinderDialog } from "@/components/BinderDialog";
import { CategoriesCard } from "@/components/CategoriesCard";
import { Header } from "@/components/Header";
import { HomeSkeleton } from "@/components/HomeSkeleton";
import { LoadingPill } from "@/components/LoadingPill";
import { ManageCategories } from "@/components/ManageCategories";
import { ManageExpenses } from "@/components/ManageExpenses";
import { MandatoryCard } from "@/components/MandatoryCard";
import { fonts, useColors } from "@/constants/theme";
import { useCategories } from "@/hooks/useCategories";
import { scaled, useScale } from "@/hooks/useScale";
import { formatAmount } from "@/utils/amount";
import { findMandatoryCategory, isMandatoryCategory } from "@/utils/categories";
import { filterByPeriod } from "@/utils/period";
import { shiftMonth } from "@/utils/shiftMonth";

export default function Index() {
  const colors = useColors();
  const scale = useScale();
  const insets = useSafeAreaInsets();
  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const [dialogCategoryId, setDialogCategoryId] = useState<number | null>(null);
  const [manageCategoriesOpen, setManageCategoriesOpen] = useState(false);
  const [period, setPeriod] = useState({ month: 9, year: 2026 });
  const { categories, summary, loading, error, reload } = useCategories(period);
  const periodCategories = useMemo(() => filterByPeriod(categories, period), [categories, period]);
  const initialLoading = loading && summary === null;
  const dialogCategory = periodCategories.find((category) => category.id === dialogCategoryId);
  const mandatoryCategory = findMandatoryCategory(periodCategories);
  const otherCategories = periodCategories.filter((category) => !isMandatoryCategory(category.name));

  return (
    <View style={styles.root}>
      <BlurTargetView ref={blurTarget} style={styles.root}>
        <View style={[styles.screen, { backgroundColor: colors.background }]}>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[
                styles.headerBand,
                {
                  paddingTop: insets.top + scaled(10, scale),
                  paddingBottom: scaled(14, scale),
                  paddingLeft: insets.left + 14,
                  paddingRight: insets.right + 14,
                },
              ]}
            >
              <Header
                userName="Koruji"
                month={period.month}
                year={period.year}
                remaining="1040, 61"
                savings="100, 00"
                expenses={summary ? formatAmount(summary.expenses) : initialLoading ? null : "…"}
                onPreviousMonth={() => setPeriod(shiftMonth(period, -1))}
                onNextMonth={() => setPeriod(shiftMonth(period, 1))}
              />
            </View>
            <View
              style={[
                styles.body,
                {
                  paddingLeft: insets.left + 14,
                  paddingRight: insets.right + 14,
                  paddingBottom: insets.bottom + 24,
                },
              ]}
            >
              {error ? (
                <View style={styles.feedback}>
                  <Text style={[styles.feedbackText, { color: colors.text }]}>{error}</Text>
                  <Pressable accessibilityRole="button" onPress={reload}>
                    <Text style={[styles.retry, { color: colors.text }]}>Réessayer</Text>
                  </Pressable>
                </View>
              ) : initialLoading ? (
                <HomeSkeleton />
              ) : (
                <>
                  <MandatoryCard
                    expenses={mandatoryCategory?.expenses ?? []}
                    total={mandatoryCategory?.amount ?? 0}
                  />
                  <CategoriesCard
                    categories={otherCategories}
                    total={summary?.categories_expenses ?? 0}
                    onManageExpenses={(category) => setDialogCategoryId(category.id)}
                    onManageCategories={() => setManageCategoriesOpen(true)}
                  />
                </>
              )}
            </View>
          </ScrollView>
          {loading ? <LoadingPill text={summary ? "Mise à jour…" : "Chargement…"} /> : null}
        </View>
      </BlurTargetView>

      <BinderDialog
        visible={dialogCategory !== undefined}
        onClose={() => setDialogCategoryId(null)}
        title={dialogCategory?.name ?? ""}
        blurTarget={blurTarget}
      >
        {dialogCategory ? (
          <ManageExpenses category={dialogCategory} period={period} onChanged={reload} />
        ) : null}
      </BinderDialog>

      <BinderDialog
        visible={manageCategoriesOpen}
        onClose={() => setManageCategoriesOpen(false)}
        title="Gérer les catégories"
        blurTarget={blurTarget}
      >
        <ManageCategories categories={categories} period={period} onChanged={reload} />
      </BinderDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  headerBand: {
    width: "100%",
    alignItems: "center",
  },
  feedback: {
    alignItems: "center",
    gap: 12,
  },
  feedbackText: {
    fontFamily: fonts.monoRegular,
    fontSize: 14,
    textAlign: "center",
  },
  retry: {
    fontFamily: fonts.monoSemiBold,
    fontSize: 14,
    textDecorationLine: "underline",
  },
  body: {
    flex: 1,
    alignItems: "center",
    gap: 24,
    paddingTop: 24,
  },
});
