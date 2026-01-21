import { View } from 'react-native';
import { Chips } from '@/design/components/chips';
import { useTranslation } from 'react-i18next';
import { spacing } from '@/design/tokens/spacing';

export type SearchFilter = 'top' | 'latest' | 'photo' | 'video' | 'link' | 'profile';

interface FilterBarProps {
  selected: SearchFilter;
  onSelect: (filter: SearchFilter) => void;
}

const FILTER_KEYS: SearchFilter[] = ['top', 'latest', 'photo', 'video', 'link', 'profile'];

export default function FilterBar({ selected, onSelect }: FilterBarProps) {
  const { t } = useTranslation();

  const chipItems = FILTER_KEYS.map(key => ({
    id: key,
    label: t(`search.filters.${key}`)
  }));

  return (
    <View style={{ paddingVertical: spacing.xs }}>
      <Chips
        items={chipItems}
        selectedId={selected}
        onSelect={(id) => onSelect(id as SearchFilter)}
      />
    </View>
  );
}
