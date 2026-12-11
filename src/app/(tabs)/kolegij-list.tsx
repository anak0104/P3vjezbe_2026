import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AnimatedFAB } from '@/components/animatedFAB';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ScreenContainer } from '@/components/screen-container';
import { SkeletonCard } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Kolegij } from '@/models/kolegij';
import { getKolegijErrorMessage } from '@/services/providers/apiKolegijProvider';
import { kolegijFacade } from '@/services/kolegijFacade';

export default function KolegijListScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [kolegiji, setKolegiji] = useState<Kolegij[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');
  const [selectedKolegij, setSelectedKolegij] = useState<Kolegij | null>(null);

  const loadKolegiji = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setIsLoading(true);
    setError('');
    try {
      setKolegiji(await kolegijFacade.getKolegiji());
    } catch (loadError) {
      setError(`Greška pri dohvaćanju kolegija. ${getKolegijErrorMessage(loadError)}`);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadKolegiji();
    }, [loadKolegiji])
  );

  const filtriraniKolegiji = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return kolegiji
      .filter((kolegij) =>
        !query
        || kolegij.naziv.toLocaleLowerCase().includes(query)
        || String(kolegij.brojECTS).includes(query)
        || kolegij.datumOd.includes(query)
      )
      .sort((first, second) => first.naziv.localeCompare(second.naziv, 'hr', { sensitivity: 'base' }));
  }, [kolegiji, search]);

  const executeDelete = async () => {
    if (!selectedKolegij || isDeleting) return;
    setIsDeleting(true);
    try {
      const deleted = await kolegijFacade.deleteKolegij(selectedKolegij.sifra);
      if (deleted) await loadKolegiji(true);
      else setError('Kolegij nije obrisan.');
    } catch (deleteError) {
      setError(`Greška pri brisanju kolegija. ${getKolegijErrorMessage(deleteError)}`);
    } finally {
      setIsDeleting(false);
      setSelectedKolegij(null);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <ThemedText type="h1">Popis kolegija</ThemedText>
        <TextInput
          accessibilityLabel="Pretraži kolegije"
          placeholder="Pretraži naziv ili datum"
          placeholderTextColor={theme.text.secondary}
          value={search}
          onChangeText={setSearch}
          style={[
            styles.searchInput,
            {
              backgroundColor: theme.surface.input,
              borderColor: theme.border.subtle,
              color: theme.text.primary,
            },
          ]}
        />
        {error ? (
          <View style={styles.error}>
            <ThemedText accessibilityLiveRegion="polite" themeColor="status.error">
              {error}
            </ThemedText>
            <Button
              title="Pokušaj ponovno"
              variant="secondary"
              onPress={() => void loadKolegiji(true)}
            />
          </View>
        ) : null}
      </View>

      <FlatList
        data={filtriraniKolegiji}
        keyExtractor={(item) => String(item.sifra)}
        contentContainerStyle={styles.listContent}
        refreshing={refreshing}
        onRefresh={() => void loadKolegiji(true)}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.empty}>
            {isLoading ? (
              <View style={styles.skeletonList}>
                <SkeletonCard />
                <SkeletonCard />
              </View>
            ) : (
              <ThemedText themeColor="text.secondary">
                {error ? 'Nije moguće prikazati kolegije.' : 'Nema pronađenih kolegija.'}
              </ThemedText>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Uredi kolegij ${item.naziv}`}
              style={styles.cardInfo}
              onPress={() => router.push({
                pathname: '/(stack)/kolegij-edit',
                params: { sifra: item.sifra },
              })}
            >
              <ThemedText type="subtitle" numberOfLines={2}>{item.naziv}</ThemedText>
              <ThemedText themeColor="text.secondary">
                {item.brojECTS} ECTS · Početak: {item.datumOd} · Šifra: #{item.sifra}
              </ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Obriši kolegij ${item.naziv}`}
              accessibilityHint="Traži potvrdu prije brisanja"
              hitSlop={4}
              style={[styles.deleteButton, { backgroundColor: theme.status.errorBackground }]}
              onPress={() => setSelectedKolegij(item)}
            >
              <ThemedText themeColor="status.error" style={styles.deleteText}>Obriši</ThemedText>
            </Pressable>
          </Card>
        )}
      />

      <AnimatedFAB href="/kolegij-add" text="Dodaj kolegij" icon="+" />

      <Modal
        transparent
        visible={!!selectedKolegij}
        animationType="fade"
        onRequestClose={() => {
          if (!isDeleting) setSelectedKolegij(null);
        }}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay.modal }]}>
          <Card style={styles.modalContent}>
            <ThemedText type="subtitle">Potvrda brisanja</ThemedText>
            <ThemedText themeColor="text.secondary" style={styles.modalMessage}>
              Želite li obrisati kolegij {selectedKolegij?.naziv}? Ova radnja se ne može poništiti.
            </ThemedText>
            <View style={styles.modalActions}>
              <Button
                title="Odustani"
                variant="secondary"
                onPress={() => setSelectedKolegij(null)}
                style={styles.modalButton}
                disabled={isDeleting}
              />
              <Button
                title="Obriši"
                variant="danger"
                onPress={() => void executeDelete()}
                style={styles.modalButton}
                loading={isDeleting}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  searchInput: {
    width: '100%',
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
  },
  error: {
    gap: Spacing.two,
  },
  listContent: {
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: 120,
    gap: Spacing.three,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: Spacing.six,
  },
  skeletonList: {
    width: '100%',
    gap: Spacing.three,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    padding: Spacing.three,
  },
  cardInfo: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    gap: 4,
  },
  deleteButton: {
    minHeight: 48,
    minWidth: 64,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: Spacing.two,
  },
  deleteText: {
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  modalMessage: {
    lineHeight: 22,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  modalButton: {
    flex: 1,
  },
});
