import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DatePicker } from '@/components/date-picker';
import { Input } from '@/components/input';
import { KolegijStudenti } from '@/components/kolegij-studenti';
import { ScreenContainer } from '@/components/screen-container';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { KolegijDTO } from '@/models/kolegij';
import {
  getKolegijErrorMessage,
  getKolegijFieldErrors,
  type KolegijFieldErrors,
} from '@/services/providers/apiKolegijProvider';
import { kolegijFacade } from '@/services/kolegijFacade';

interface KolegijFormProps {
  mode: 'create' | 'edit';
  sifra?: number;
}

function isValidDatum(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (month < 1 || month > 12) return false;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= daysInMonth[month - 1];
}

export function KolegijForm({ mode, sifra }: KolegijFormProps) {
  const router = useRouter();
  const [naziv, setNaziv] = useState('');
  const [brojECTS, setBrojECTS] = useState('');
  const [datumOd, setDatumOd] = useState('');
  const [fieldErrors, setFieldErrors] = useState<KolegijFieldErrors>({});
  const [poruka, setPoruka] = useState(
    mode === 'edit' && !sifra ? 'Kolegij nije pronađen.' : ''
  );
  const [isLoading, setIsLoading] = useState(mode === 'edit' && !!sifra);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (mode !== 'edit' || !sifra) return;

    let active = true;
    kolegijFacade.getKolegijBySifra(sifra)
      .then((kolegij) => {
        if (!active) return;
        if (!kolegij) {
          setPoruka('Kolegij nije pronađen.');
          return;
        }
        setNaziv(kolegij.naziv);
        setBrojECTS(String(kolegij.brojECTS));
        setDatumOd(kolegij.datumOd);
      })
      .catch((error: unknown) => {
        if (active) {
          setPoruka(`Greška pri učitavanju kolegija. ${getKolegijErrorMessage(error)}`);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, sifra]);

  const handleSave = async () => {
    Keyboard.dismiss();
    setPoruka('');
    setFieldErrors({});

    const ects = Number(brojECTS);
    if (!naziv.trim()) {
      setFieldErrors({ naziv: 'Unesite naziv kolegija.' });
      return;
    }
    if (!/^\d+$/.test(brojECTS) || !Number.isInteger(ects) || ects < 1 || ects > 60) {
      setFieldErrors({ brojECTS: 'Unesite cijeli broj od 1 do 60.' });
      return;
    }
    if (!isValidDatum(datumOd)) {
      setFieldErrors({ datumOd: 'Unesite valjan datum u obliku GGGG-MM-DD.' });
      return;
    }

    const podaci: KolegijDTO = {
      naziv: naziv.trim(),
      brojECTS: ects,
      datumOd,
    };

    setIsSaving(true);
    try {
      if (mode === 'create') {
        await kolegijFacade.addKolegij(podaci);
      } else if (!sifra || !(await kolegijFacade.updateKolegij(sifra, podaci))) {
        setPoruka('Kolegij nije pronađen. Promjene nisu spremljene.');
        return;
      }
      router.replace('/kolegij-list');
    } catch (error) {
      const backendFieldErrors = getKolegijFieldErrors(error);
      setFieldErrors(backendFieldErrors);
      setPoruka(
        Object.keys(backendFieldErrors).length
          ? 'Provjerite unesene podatke.'
          : getKolegijErrorMessage(error)
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <ScreenContainer edges={['left', 'right', 'bottom']}>
        <View style={styles.loading}>
          <Skeleton style={styles.loadingLine} />
          <Skeleton style={styles.loadingCard} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer edges={['left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            <ThemedText type="h1">
              {mode === 'create' ? 'Dodaj kolegij' : 'Uredi kolegij'}
            </ThemedText>
            <ThemedText themeColor="text.secondary">
              Unesite naziv, broj ECTS bodova i datum početka kolegija.
            </ThemedText>

            <Card style={styles.form}>
              <Input
                label="Naziv kolegija"
                value={naziv}
                error={fieldErrors.naziv}
                placeholder="Unesite naziv kolegija"
                autoCapitalize="sentences"
                returnKeyType="next"
                onChangeText={(value) => {
                  setNaziv(value);
                  setFieldErrors((previous) => ({ ...previous, naziv: undefined }));
                }}
              />
              <Input
                label="Broj ECTS bodova"
                value={brojECTS}
                error={fieldErrors.brojECTS}
                placeholder="Unesite broj ECTS bodova"
                keyboardType="number-pad"
                onChangeText={(value) => {
                  setBrojECTS(value);
                  setFieldErrors((previous) => ({ ...previous, brojECTS: undefined }));
                }}
              />
              <DatePicker
                label="Datum početka"
                value={datumOd}
                error={fieldErrors.datumOd}
                onChange={(value) => {
                  setDatumOd(value);
                  setFieldErrors((previous) => ({ ...previous, datumOd: undefined }));
                }}
              />

              {poruka ? (
                <ThemedText
                  accessibilityLiveRegion="polite"
                  themeColor="status.error"
                  type="caption"
                >
                  {poruka}
                </ThemedText>
              ) : null}

              <View style={styles.actions}>
                <Button
                  title="Natrag"
                  variant="secondary"
                  onPress={() => router.replace('/kolegij-list')}
                />
                <Button
                  title={mode === 'create' ? 'Dodaj kolegij' : 'Spremi promjene'}
                  loading={isSaving}
                  onPress={handleSave}
                />
              </View>
            </Card>
            {mode === 'edit' && sifra ? <KolegijStudenti sifraKolegij={sifra} /> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
  form: {
    marginTop: Spacing.two,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    justifyContent: 'flex-end',
  },
  loading: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  loadingLine: {
    width: '60%',
    height: 28,
  },
  loadingCard: {
    height: 280,
  },
});
