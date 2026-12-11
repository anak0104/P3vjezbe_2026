import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface DatePickerProps {
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}

const WEEKDAYS = ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned'];

function parseDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month
    || date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(value: string): string {
  const date = parseDate(value);
  return date
    ? new Intl.DateTimeFormat('hr-HR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date)
    : '';
}

export function DatePicker({ label, value, error, onChange }: DatePickerProps) {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);
  const [month, setMonth] = useState(() => {
    const initial = parseDate(value) ?? new Date();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });

  const openCalendar = () => {
    const initial = parseDate(value) ?? new Date();
    setMonth(new Date(initial.getFullYear(), initial.getMonth(), 1));
    setVisible(true);
  };

  const changeMonth = (amount: number) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  };

  const firstWeekday = (month.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: 42 }, (_, index) => {
    const day = index - firstWeekday + 1;
    return day > 0 && day <= daysInMonth ? day : null;
  });
  const monthLabel = new Intl.DateTimeFormat('hr-HR', {
    month: 'long',
    year: 'numeric',
  }).format(month);
  const selectedDate = parseDate(value);
  const today = formatDate(new Date());

  return (
    <>
      <View style={styles.container}>
        <ThemedText type="caption" style={styles.label}>{label}</ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={
            error ? `${error} Otvara kalendar za odabir datuma.` : 'Otvara kalendar za odabir datuma.'
          }
          accessibilityState={{ expanded: visible }}
          onPress={openCalendar}
          style={[
            styles.dateButton,
            {
              backgroundColor: theme.surface.input,
              borderColor: error ? theme.status.error : theme.border.subtle,
            },
          ]}
        >
          <ThemedText themeColor={value ? 'text.primary' : 'text.secondary'}>
            {formatDisplayDate(value) || 'Odaberi datum'}
          </ThemedText>
          <ThemedText themeColor="accent.strong" accessibilityElementsHidden importantForAccessibility="no">
            Odaberi
          </ThemedText>
        </Pressable>
        {error ? (
          <ThemedText accessibilityLiveRegion="polite" themeColor="status.error" type="caption">
            {error}
          </ThemedText>
        ) : null}
      </View>

      <Modal
        transparent
        visible={visible}
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <View style={[styles.overlay, { backgroundColor: theme.overlay.modal }]}>
          <Card style={styles.calendar}>
            <ThemedText type="h2">Odaberi datum</ThemedText>

            <View style={styles.monthHeader}>
              <Button
                title="‹"
                variant="secondary"
                accessibilityLabel="Prethodni mjesec"
                onPress={() => changeMonth(-1)}
              />
              <ThemedText type="subtitle" style={styles.monthTitle}>
                {monthLabel}
              </ThemedText>
              <Button
                title="›"
                variant="secondary"
                accessibilityLabel="Sljedeći mjesec"
                onPress={() => changeMonth(1)}
              />
            </View>

            <View style={styles.grid}>
              {WEEKDAYS.map((weekday) => (
                <View key={weekday} style={styles.dayCell}>
                  <ThemedText type="caption" themeColor="text.secondary" style={styles.dayText}>
                    {weekday}
                  </ThemedText>
                </View>
              ))}
              {days.map((day, index) => {
                if (day === null) {
                  return <View key={`empty-${index}`} style={styles.dayCell} />;
                }

                const date = new Date(month.getFullYear(), month.getMonth(), day);
                const dateValue = formatDate(date);
                const isSelected = selectedDate?.getTime() === date.getTime();
                const isToday = dateValue === today;

                return (
                  <Pressable
                    key={dateValue}
                    accessibilityRole="button"
                    accessibilityLabel={`${day}. ${monthLabel}`}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      onChange(dateValue);
                      setVisible(false);
                    }}
                    style={[
                      styles.dayCell,
                      styles.dayButton,
                      {
                        backgroundColor: isSelected ? theme.accent.primary : 'transparent',
                        borderColor: isToday ? theme.accent.strong : 'transparent',
                      },
                    ]}
                  >
                    <ThemedText
                      themeColor={isSelected ? 'text.inverse' : 'text.primary'}
                      style={styles.dayText}
                    >
                      {day}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.actions}>
              <Button
                title="Odustani"
                variant="secondary"
                onPress={() => setVisible(false)}
                style={styles.actionButton}
              />
              <Button
                title="Danas"
                onPress={() => {
                  onChange(today);
                  setVisible(false);
                }}
                style={styles.actionButton}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  label: {
    fontWeight: '700',
  },
  dateButton: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  calendar: {
    width: '100%',
    maxWidth: 420,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  monthTitle: {
    textTransform: 'capitalize',
    textAlign: 'center',
    flex: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayButton: {
    borderWidth: 1,
    borderRadius: 22,
  },
  dayText: {
    textAlign: 'center',
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  actionButton: {
    flex: 1,
  },
});
