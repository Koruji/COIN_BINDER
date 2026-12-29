import { useNavigation } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BinderDialog } from "@/components/BinderDialog";
import { CardColumns } from "@/components/CardColumns";
import { CategoriesCard } from "@/components/CategoriesCard";
import { DataUnavailable } from "@/components/DataUnavailable";
import { ErrorPill } from "@/components/ErrorPill";
import { Header } from "@/components/Header";
import { HomeSkeleton } from "@/components/HomeSkeleton";
import { LoadingPill } from "@/components/LoadingPill";
import { ManageCategories } from "@/components/ManageCategories";
import { ManageExpenses } from "@/components/ManageExpenses";
import { MandatoryCard } from "@/components/MandatoryCard";
import { useColors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { useCategories } from "@/hooks/useCategories";
import { LOADER_MIN_DURATION, useDelayedFlag } from "@/hooks/useDelayedFlag";
import { usePinnedHeader } from "@/hooks/usePinnedHeader";
import { scaled, useScale } from "@/hooks/useScale";
import { CategoryRow } from "@/types/categories";
import { MonthSummary } from "@/types/summary";
import { formatAmount } from "@/utils/amount";
import { findMandatoryCategory, isMandatoryCategory } from "@/utils/categories";
import { currentPeriod, filterByPeriod } from "@/utils/period";
import { shiftMonth } from "@/utils/shiftMonth";

type ShownMonth = {
  categories: CategoryRow[];
  summary: MonthSummary;
};

export default function Index() {
  const colors = useColors();
  const scale = useScale();
  const insets = useSafeAreaInsets();
  const pinned = usePinnedHeader();
  const { state } = useAuth();
  const username = state.status === "authenticated" ? state.user.username : "";
  const [dialogCategoryId, setDialogCategoryId] = useState<number | null>(null);
  const [manageCategoriesOpen, setManageCategoriesOpen] = useState(false);
  const [period, setPeriod] = useState(() => currentPeriod());
  const navigation = useNavigation();
  useEffect(
    () => navigation.addListener("tabPress" as never, () => setPeriod(currentPeriod())),
    [navigation],
  );
  const { categories, summary, loading, error, reload } = useCategories(period);
  const periodCategories = useMemo(() => filterByPeriod(categories, period), [categories, period]);
  const initialLoading = loading && summary === null;
  const showSkeleton = useDelayedFlag(initialLoading, LOADER_MIN_DURATION);
  const showPill = useDelayedFlag(loading, LOADER_MIN_DURATION);
  const [lastMonth, setLastMonth] = useState<ShownMonth | null>(null);
  if (summary && lastMonth?.summary !== summary) {
    setLastMonth({ categories: periodCategories, summary });
  }
  const shownMonth = summary ? { categories: periodCategories, summary } : lastMonth;
  const dialogCategory = periodCategories.find((category) => category.id === dialogCategoryId);
  const shownCategories = shownMonth?.categories ?? [];
  const mandatoryCategory = findMandatoryCategory(shownCategories);
  const otherCategories = shownCategories.filter((category) => !isMandatoryCategory(category.name));

  function headerExpenses() {
    if (showSkeleton) return null;
    if (summary) return formatAmount(summary.expenses);
    if (error) return "—";
    return shownMonth ? formatAmount(shownMonth.summary.expenses) : " ";
  }

  const header = (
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
        userName={username}
        month={period.month}
        year={period.year}
        expenses={headerExpenses()}
        onPreviousMonth={() => setPeriod(shiftMonth(period, -1))}
        onNextMonth={() => setPeriod(shiftMonth(period, 1))}
      />
    </View>
  );

  return (
    <View style={styles.root}>
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {pinned ? header : null}
        <ScrollView
          testID="home-scroll"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {pinned ? null : header}
          <View
            style={[
              styles.body,
              {
                paddingLeft: insets.left + 14,
                paddingRight: insets.right + 14,
                paddingBottom: 24,
              },
            ]}
          >
            {showSkeleton ? (
              <HomeSkeleton />
            ) : error && !summary ? (
              <DataUnavailable error={error} onRetry={reload} />
            ) : shownMonth ? (
              <View style={[styles.cards, { pointerEvents: summary ? "auto" : "none" }]}>
                <CardColumns
                  left={
                    <MandatoryCard
                      expenses={mandatoryCategory?.expenses ?? []}
                      total={mandatoryCategory?.amount ?? 0}
                    />
                  }
                  right={
                    <CategoriesCard
                      categories={otherCategories}
                      total={shownMonth.summary.categories_expenses}
                      onManageExpenses={(category) => setDialogCategoryId(category.id)}
                      onManageCategories={() => setManageCategoriesOpen(true)}
                    />
                  }
                />
              </View>
            ) : null}
          </View>
        </ScrollView>
        {showPill ? (
          <LoadingPill text={showSkeleton || !shownMonth ? "Chargement…" : "Mise à jour…"} />
        ) : error && summary ? (
          <ErrorPill
            text="Mise à jour impossible"
            actionLabel={error.kind === "missing" ? "Actualiser" : "Réessayer"}
            onAction={reload}
          />
        ) : null}
      </View>

      <BinderDialog
        visible={dialogCategory !== undefined}
        onClose={() => setDialogCategoryId(null)}
        title={dialogCategory?.name ?? ""}
      >
        {dialogCategory ? (
          <ManageExpenses
            category={dialogCategory}
            categories={periodCategories}
            period={period}
            onChanged={reload}
          />
        ) : null}
      </BinderDialog>

      <BinderDialog
        visible={manageCategoriesOpen}
        onClose={() => setManageCategoriesOpen(false)}
        title="Gérer les catégories"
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
  cards: {
    alignSelf: "stretch",
    alignItems: "center",
  },
  body: {
    flex: 1,
    alignItems: "center",
    gap: 24,
    paddingTop: 24,
  },
});
