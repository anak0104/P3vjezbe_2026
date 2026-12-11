import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  type TextInputInstance,
  View,
} from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Input } from '@/components/input';
import { ScreenContainer } from '@/components/screen-container';
import { Skeleton } from '@/components/skeleton';
import { StudentKolegiji } from '@/components/student-kolegiji';
import { StudentPhoto } from '@/components/student-photo';
import { ThemedText } from '@/components/themed-text';
import { getOsobaApiErrorMessage } from '@/services/providers/apiOsobaProvider';
import { osobaFacade } from '@/services/osobaFacade';
import { Spacing } from '@/constants/theme';

interface PersonFormProps {
  mode: 'create' | 'edit';
  personId?: number;
}

export function PersonForm({ mode, personId }: PersonFormProps) {
  const router = useRouter();
  const nameInput = useRef<TextInputInstance>(null);
  const surnameInput = useRef<TextInputInstance>(null);
  const descriptionInput = useRef<TextInputInstance>(null);
  const [ime, setIme] = useState('');
  const [prezime, setPrezime] = useState('');
  const [kratkiOpis, setKratkiOpis] = useState('');
  const [slika, setSlika] = useState<string | null>(null);
  const [message, setMessage] = useState(
    mode === 'edit' && !personId ? 'Osoba nije pronađena.' : ''
  );
  const [nameError, setNameError] = useState('');
  const [surnameError, setSurnameError] = useState('');
  const [jmbagError, setJmbagError] = useState('');
  const [isLoading, setIsLoading] = useState(mode === 'edit' && !!personId);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (mode !== 'edit' || !personId) return;

    let active = true;
    osobaFacade.getOsobaBySifra(personId)
      .then(({ data }) => {
        if (!active) return;
        if (!data) {
          setMessage('Osoba nije pronađena.');
          return;
        }
        setIme(data.ime);
        setPrezime(data.prezime);
        setKratkiOpis(data.kratkiOpis || '');
        setSlika(data.slika ?? null);
      })
      .catch(() => {
        if (active) setMessage('Greška pri učitavanju podataka osobe. Pokušajte ponovno.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, personId]);

  const formatName = (value: string) => {
    const trimmed = value.trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase() : '';
  };

  const handleSave = async () => {
    Keyboard.dismiss();
    setNameError('');
    setSurnameError('');
    setJmbagError('');
    setMessage('');

    if (!ime.trim()) {
      setNameError('Unesite ime.');
      nameInput.current?.focus();
      return;
    }
    if (/^\d+$/.test(ime.trim())) {
      setNameError('Ime ne smije sadržavati samo brojeve.');
      nameInput.current?.focus();
      return;
    }
    if (!prezime.trim()) {
      setSurnameError('Unesite prezime.');
      surnameInput.current?.focus();
      return;
    }
    if (/^\d+$/.test(prezime.trim())) {
      setSurnameError('Prezime ne smije sadržavati samo brojeve.');
      surnameInput.current?.focus();
      return;
    }
    if (!kratkiOpis.trim()) {
      setJmbagError('Unesite JMBAG.');
      descriptionInput.current?.focus();
      return;
    }

    setIsSaving(true);
    try {
      const person = {
        sifra: mode === 'edit' ? personId ?? 0 : 0,
        ime: formatName(ime),
        prezime: formatName(prezime),
        kratkiOpis: kratkiOpis.trim(),
      };

      if (mode === 'create') {
        await osobaFacade.addOsoba(person);
      } else {
        const updated = await osobaFacade.updateOsoba(person);
        if (!updated) {
          setMessage('Osoba nije pronađena. Promjene nisu spremljene.');
          return;
        }
      }

      router.replace('/osoba-list');
    } catch (error) {
      setMessage(getOsobaApiErrorMessage(error));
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
              {mode === 'create' ? 'Dodaj osobu' : 'Uredi osobu'}
            </ThemedText>
            <ThemedText themeColor="text.secondary">
              Unesite osnovne podatke. Obavezna su ime i prezime.
            </ThemedText>

            <Card style={styles.form}>
              <Input
                ref={nameInput}
                label="Ime"
                value={ime}
                error={nameError}
                placeholder="Unesite ime"
                autoCapitalize="words"
                returnKeyType="next"
                onChangeText={(value) => {
                  setIme(value);
                  setNameError('');
                }}
                onSubmitEditing={() => surnameInput.current?.focus()}
              />
              <Input
                ref={surnameInput}
                label="Prezime"
                value={prezime}
                error={surnameError}
                placeholder="Unesite prezime"
                autoCapitalize="words"
                returnKeyType="next"
                onChangeText={(value) => {
                  setPrezime(value);
                  setSurnameError('');
                }}
                onSubmitEditing={() => descriptionInput.current?.focus()}
              />
              <Input
                ref={descriptionInput}
                label="JMBAG"
                value={kratkiOpis}
                error={jmbagError}
                placeholder="Unesite JMBAG studenta"
                style={styles.description}
                onChangeText={(value) => {
                  setKratkiOpis(value);
                  setJmbagError('');
                }}
              />

              {message ? (
                <ThemedText
                  accessibilityLiveRegion="polite"
                  themeColor="status.error"
                  type="caption"
                >
                  {message}
                </ThemedText>
              ) : null}

              <View style={styles.actions}>
                <Button
                  title="Natrag"
                  variant="secondary"
                  onPress={() => router.replace('/osoba-list')}
                />
                <Button
                  title={mode === 'create' ? 'Dodaj osobu' : 'Spremi promjene'}
                  loading={isSaving}
                  onPress={handleSave}
                />
              </View>
            </Card>
            {mode === 'edit' && personId ? (
              <>
                <StudentPhoto
                  studentId={personId}
                  image={slika}
                  onImageChange={setSlika}
                />
                <StudentKolegiji studentId={personId} />
              </>
            ) : null}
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
  description: {
    minHeight: 25,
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
