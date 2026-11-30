// The Key dropdown of the Figma file: a field that shows the key and opens a menu
// with one row per key. The selected row is marked with a check.

import { Pressable, StyleSheet } from 'react-native';

import { colors, Icon, radius } from '@/theme';

import { AppText } from './AppText';
import { Popover, useAnchor } from './Popover';

interface KeyDropdownProps {
  value: string;
  options: string[];
  onChange: (key: string) => void;
}

export function KeyDropdown({ value, options, onChange }: KeyDropdownProps) {
  const { ref, anchor, open, close } = useAnchor();
  const isOpen = anchor !== null;
  return (
    <>
      <Pressable
        ref={ref}
        accessibilityRole="button"
        accessibilityLabel={`Key: ${value}`}
        aria-expanded={isOpen}
        onPress={open}
        style={[styles.field, isOpen ? styles.fieldOpen : null]}
        testID="key-dropdown"
      >
        <AppText variant="body" numberOfLines={1} style={styles.value}>
          {value}
        </AppText>
        <Icon name="chevron-down" size={18} color={colors.ink2} />
      </Pressable>
      <Popover anchor={anchor} onClose={close} testID="key-menu">
        {options.map((option) => {
          const selected = option === value;
          return (
            <Pressable
              key={option}
              accessibilityRole="menuitem"
              aria-selected={selected}
              onPress={() => {
                onChange(option);
                close();
              }}
              // A row is 40 high. hitSlop makes the touch target 44.
              hitSlop={{ top: 2, bottom: 2 }}
              style={({ pressed }) => [styles.row, selected || pressed ? styles.rowSelected : null]}
              testID={`key-option-${option}`}
            >
              <AppText variant={selected ? 'bodyStrong' : 'body'}>{option}</AppText>
              {selected ? <Icon name="check" size={16} color={colors.ink1} /> : null}
            </Pressable>
          );
        })}
      </Popover>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 48,
    borderRadius: radius.control,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  // Open: a 1.5 px dark border. The padding shrinks by the same amount so nothing moves.
  fieldOpen: { borderWidth: 1.5, borderColor: colors.ink1, paddingHorizontal: 13.5 },
  value: { flex: 1 },
  row: {
    height: 40,
    borderRadius: radius.small,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowSelected: { backgroundColor: colors.bgRaised },
});
