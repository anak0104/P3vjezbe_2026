import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Kolegij } from '@/models/kolegij';
import type { KolegijUpis } from '@/models/upis';
import { getKolegijErrorMessage } from '@/services/providers/apiKolegijProvider';
import { getOsobaApiErrorMessage } from '@/services/providers/apiOsobaProvider';
import { kolegijFacade } from '@/services/kolegijFacade';
import { osobaFacade } from '@/services/osobaFacade';

interface StudentKolegijiProps {
  studentId: number;
}

function formatDatumUpisa(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('hr-HR');
}

export function StudentKolegiji({ studentId }: StudentKolegijiProps) {
  const theme = useTheme();
  const [upisaniKolegiji, setUpisaniKolegiji] = useState<KolegijUpis[]>([]);
  const [sviKolegiji, setSviKolegiji] = useState<Kolegij[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [poruka, setPoruka] = useState('');
  const [pretraga, setPretraga] = useState('');
  const [odabranZaBrisanje, setOdabranZaBrisanje] = useState<KolegijUpis | null>(null);
  const [odabranZaUpis, setOdabranZaUpis] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      osobaFacade.getUpisaniKolegiji(studentId),
      kolegijFacade.getKolegiji(),
    ])
      .then(([upisani, svi]) => {
        if (!active) return;
        setUpisaniKolegiji(upisani);
        setSviKolegiji(svi);
        setPoruka('');
      })
      .catch((error: unknown) => {
        if (active) {
          setPoruka(`Greška pri dohvaćanju upisanih kolegija. ${getKolegijErrorMessage(error)}`);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey, studentId]);

  const reloadData = () => {
    setPoruka('');
    setIsLoading(true);
    setReloadKey((previous) => previous + 1);
  };

  const dostupniKolegiji = useMemo(() => {
    const upisaneSifre = new Set(upisaniKolegiji.map(({ sifra }) => sifra));
    const query = pretraga.trim().toLocaleLowerCase();
    return sviKolegiji
      .filter((kolegij) =>
        !upisaneSifre.has(kolegij.sifra)
        && (!query
          || kolegij.naziv.toLocaleLowerCase().includes(query)
          || String(kolegij.brojECTS).includes(query))
      )
      .sort((first, second) => first.naziv.localeCompare(second.naziv, 'hr', { sensitivity: 'base' }));
  }, [pretraga, sviKolegiji, upisaniKolegiji]);

  const abecednoUpisaniKolegiji = useMemo(
    () => [...upisaniKolegiji].sort(
      (first, second) => first.naziv.localeCompare(second.naziv, 'hr', { sensitivity: 'base' })
    ),
    [upisaniKolegiji]
  );

  const upisiStudenta = async (kolegij: Kolegij) => {
    if (isMutating) return;
    setIsMutating(true);
    setPoruka('');
    try {
      await osobaFacade.upisiNaKolegij(studentId, kolegij.sifra);
      setOdabranZaUpis(false);
      setPretraga('');
      reloadData();
    } catch (error) {
      setPoruka(`Greška pri upisu na kolegij. ${getOsobaApiErrorMessage(error)}`);
    } finally {
      setIsMutating(false);
    }
  };

  const ispisiStudenta = async () => {
    if (!odabranZaBrisanje || isMutating) return;
    setIsMutating(true);
    setPoruka('');
    try {
      await osobaFacade.ispisiSaKolegija(studentId, odabranZaBrisanje.sifra);
      setOdabranZaBrisanje(null);
      reloadData();
    } catch (error) {
      setPoruka(`Greška pri ispisu s kolegija. ${getOsobaApiErrorMessage(error)}`);
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <>
      <Card style={styles.section}>
        <View style={styles.sectionHeader}>
          <ThemedText type="h2">Upisani kolegiji</ThemedText>
          <Button
            title="Upiši na kolegij"
            onPress={() => setOdabranZaUpis(true)}
            disabled={isLoading || isMutating}
          />
        </View>

        {poruka ? (
          <View style={styles.error}>
            <ThemedText accessibilityLiveRegion="polite" themeColor="status.error">
              {poruka}
            </ThemedText>
            <Button title="Pokušaj ponovno" variant="secondary" onPress={reloadData} />
          </View>
        ) : null}

        {isLoading ? (
          <ThemedText themeColor="text.secondary">Učitavam kolegije...</ThemedText>
        ) : abecednoUpisaniKolegiji.length === 0 ? (
          poruka ? null : (
            <ThemedText themeColor="text.secondary">
              Student još nije upisan ni na jedan kolegij.
            </ThemedText>
          )
        ) : (
          <View style={styles.enrolledList}>
            {abecednoUpisaniKolegiji.map((kolegij) => (
              <View
                key={kolegij.sifra}
                style={[
                  styles.enrolledRow,
                  { borderColor: theme.border.subtle, backgroundColor: theme.background.primary },
                ]}
              >
                <View style={styles.courseInfo}>
                  <ThemedText type="subtitle">{kolegij.naziv}</ThemedText>
                  <ThemedText themeColor="text.secondary">
                    {kolegij.brojECTS} ECTS · Upis: {formatDatumUpisa(kolegij.datumDodavanja)}
                  </ThemedText>
                </View>
                <Button
                  title="Ispiši se"
                  variant="danger"
                  onPress={() => setOdabranZaBrisanje(kolegij)}
                  disabled={isMutating}
                />
              </View>
            ))}
          </View>
        )}
      </Card>

      <Modal
        transparent
        visible={odabranZaUpis}
        animationType="fade"
        onRequestClose={() => {
          if (!isMutating) setOdabranZaUpis(false);
        }}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay.modal }]}>
          <Card style={styles.pickerContent}>
            <ThemedText type="h2">Odaberi kolegij</ThemedText>
            <TextInput
              accessibilityLabel="Pretraži dostupne kolegije"
              placeholder="Pretraži naziv ili ECTS"
              placeholderTextColor={theme.text.secondary}
              value={pretraga}
              onChangeText={setPretraga}
              style={[
                styles.searchInput,
                {
                  backgroundColor: theme.surface.input,
                  borderColor: theme.border.subtle,
                  color: theme.text.primary,
                },
              ]}
            />
            {poruka ? (
              <ThemedText accessibilityLiveRegion="polite" themeColor="status.error">
                {poruka}
              </ThemedText>
            ) : null}
            <FlatList
              data={dostupniKolegiji}
              keyExtractor={(item) => String(item.sifra)}
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <ThemedText themeColor="text.secondary" style={styles.empty}>
                  {isLoading
                    ? 'Učitavam kolegije...'
                    : sviKolegiji.length === 0
                      ? 'Nema dostupnih kolegija.'
                    : sviKolegiji.length === upisaniKolegiji.length
                      ? 'Student je već upisan na sve kolegije.'
                      : 'Nema kolegija koji odgovaraju pretrazi.'}
                </ThemedText>
              }
              renderItem={({ item }) => (
                <View
                  style={[
                    styles.availableRow,
                    { borderColor: theme.border.subtle },
                  ]}
                >
                  <View style={styles.courseInfo}>
                    <ThemedText type="subtitle">{item.naziv}</ThemedText>
                    <ThemedText themeColor="text.secondary">
                      {item.brojECTS} ECTS · Početak: {item.datumOd}
                    </ThemedText>
                  </View>
                  <Button
                    title="Upiši"
                    onPress={() => void upisiStudenta(item)}
                    disabled={isMutating}
                    loading={isMutating}
                  />
                </View>
              )}
            />
            <Button
              title="Zatvori"
              variant="secondary"
              onPress={() => setOdabranZaUpis(false)}
              disabled={isMutating}
            />
          </Card>
        </View>
      </Modal>

      <Modal
        transparent
        visible={!!odabranZaBrisanje}
        animationType="fade"
        onRequestClose={() => {
          if (!isMutating) setOdabranZaBrisanje(null);
        }}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay.modal }]}>
          <Card style={styles.confirmContent}>
            <ThemedText type="subtitle">Potvrda ispisa</ThemedText>
            <ThemedText themeColor="text.secondary">
              Želite li ispisati studenta s kolegija {odabranZaBrisanje?.naziv}?
            </ThemedText>
            {poruka ? (
              <ThemedText accessibilityLiveRegion="polite" themeColor="status.error">
                {poruka}
              </ThemedText>
            ) : null}
            <View style={styles.modalActions}>
              <Button
                title="Odustani"
                variant="secondary"
                onPress={() => setOdabranZaBrisanje(null)}
                disabled={isMutating}
                style={styles.modalButton}
              />
              <Button
                title="Ispiši se"
                variant="danger"
                onPress={() => void ispisiStudenta()}
                loading={isMutating}
                style={styles.modalButton}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  enrolledList: {
    gap: Spacing.two,
  },
  enrolledRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.two,
    padding: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
  },
  courseInfo: {
    flex: 1,
    minWidth: 140,
    gap: 4,
  },
  error: {
    gap: Spacing.two,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  pickerContent: {
    width: '100%',
    maxWidth: 520,
    height: '85%',
    maxHeight: 640,
    minHeight: 280,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  pickerList: {
    flex: 1,
  },
  searchInput: {
    width: '100%',
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
  },
  availableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  empty: {
    textAlign: 'center',
    paddingVertical: Spacing.four,
  },
  confirmContent: {
    width: '100%',
    maxWidth: 420,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  modalButton: {
    flex: 1,
  },
});
