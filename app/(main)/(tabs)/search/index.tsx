

import { View, ActivityIndicator, FlatList, Platform, useWindowDimensions } from 'react-native';
import { useTheme } from '@/design/theme';
import { useTranslation } from 'react-i18next';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Header } from '@/design/components/header';
import { TrendingTopics, FilterBar } from '@/features/search';
import SearchResults from '@/features/search/SearchResults';
import { Feed } from '@/features/feed';
import type { SearchFilter } from '@/features/search/FilterBar';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME, getProfilePath } from '@core/config';
import { useSession } from '@/core/state/session';
import { ActionSheetProvider } from '@expo/react-native-action-sheet';
import { Screen } from '@/design/components/navigation';
import { AppText } from '@/design/components/typography';
import { useLayout } from '@/core/contexts/LayoutContext';
import { useFocusEffect } from 'expo-router';
import { SuggestedProfiles } from '@/features/search/SuggestedProfiles';

// Isolated Search Header component
// This component manages the "fast" text state to keypresses don't re-render the heavy list below
const SearchHeader = React.memo(({ initialQuery, onSearch, onDebouncedChange, filter, onFilterSelect }: any) => {
  // We use local state for immediate feedback
  const [localQuery, setLocalQuery] = useState(initialQuery);
  const searchInputRef = React.useRef<any>(null);

  // We only sync from parent if initialQuery changes significantly (e.g. deep link)
  // We don't want to overwrite local typing if parent re-renders for other reasons
  useEffect(() => {
    // Only reset if local is empty and initial is provided, OR if initial implies a different search context
    // For now, simpler is better: Only set if we haven't touched it, or if it differs and we trust initial is fresh
    if (initialQuery && initialQuery !== localQuery) {
      setLocalQuery(initialQuery);
    }
  }, [initialQuery]);

  const handleChange = (text: string) => {
    setLocalQuery(text);
    onDebouncedChange(text);
  };

  const { t } = useTranslation();

  return (
    <View style={{ width: '100%' }}>
      <Header
        title={t('search.title')}
        variant="large"
        searchInput={{
          placeholder: t('search.placeholder'),
          value: localQuery,
          onChangeText: handleChange,
          onSubmitEditing: () => onSearch(localQuery),
          inputRef: searchInputRef,
        }}
        showBorder={false}
      />
      {/* Show filters if we have text. Passing props down ensures they work. */}
      {localQuery && localQuery.trim().length > 0 && (
        <FilterBar selected={filter} onSelect={onFilterSelect} />
      )}
    </View>
  );
});

const SearchScreen = () => {
  const { width } = useWindowDimensions();
  const theme = useTheme();
  const router = useRouter();
  const isDesktop = Platform.OS === 'web' && width >= 1024;
  const { q: qParam, filter: filterParam, autofocus } = useLocalSearchParams<{ q?: string; filter?: string; autofocus?: string }>();

  // Derived initial state
  const initialQuery = Array.isArray(qParam) ? qParam?.[0] ?? '' : qParam ?? '';
  // Force default filter to 'top' if generic
  const initialFilter = (filterParam || 'top') as SearchFilter;

  const { setActiveSection } = useLayout();

  useFocusEffect(
    useCallback(() => {
      setActiveSection('search');
    }, [setActiveSection])
  );

  // We only hold the "Slow" / "Real" query state here
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [selectedFilter, setSelectedFilter] = useState<SearchFilter>(initialFilter);

  // Sync URL params (e.g. back button)
  useEffect(() => {
    const newQuery = Array.isArray(qParam) ? qParam?.[0] ?? '' : qParam ?? '';
    if (newQuery && newQuery !== activeQuery) {
      setActiveQuery(newQuery);
    }
    if (filterParam) {
      setSelectedFilter(filterParam as SearchFilter);
    }
  }, [qParam, filterParam]);

  // Handlers wrapped in useCallback to keep Header stable
  const handleSearch = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      //   router.push('/search'); // Optional: clear
      setActiveQuery('');
      return;
    }
    setActiveQuery(trimmed);
  }, []);

  const handleDebouncedChange = useCallback((text: string) => {
    // Debounce logic is effectively "wait for user to stop" 
    // But since we are decoupling, we can just use a timeout here 
    // or rely on the fact that this callback is called on every char?
    // Wait, if SearchHeader calls this on every char, we definitely need a timer here.
    // But we need a REF to the timer to clear it.
    // We can't use a hook inside this callback easily.
    // So we move the timer logic to a ref in the component scope.
  }, []);

  // Debounce Ref
  const debounceTimer = React.useRef<NodeJS.Timeout>();

  const onHeaderInputChange = useCallback((text: string) => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setActiveQuery(text);
      // console.log('Updating active query:', text);
    }, 500);
  }, []);

  const handleFilterSelect = useCallback((f: SearchFilter) => {
    setSelectedFilter(f);
  }, []);

  const handleProfilePress = useCallback((handle: string) => {
    router.push(getProfilePath(handle) as any);
  }, [router]);

  const handleTopicPress = useCallback((topic: string) => {
    const searchTerm = topic;
    setActiveQuery(searchTerm); // Immediate update for clicks
    router.setParams({ q: searchTerm });
  }, [router]);

  // Memoize the header component so it doesn't re-render activeQuery updates (unless data passed changes)
  // Note: We pass `initialQuery` which comes from URL. 
  const headerComponent = useMemo(() => (
    <SearchHeader
      initialQuery={initialQuery || activeQuery} // Fallback to active if url is empty but we have state
      onSearch={handleSearch}
      onDebouncedChange={onHeaderInputChange}
      filter={selectedFilter}
      onFilterSelect={handleFilterSelect}
    />
  ), [initialQuery, activeQuery, selectedFilter, handleSearch, onHeaderInputChange, handleFilterSelect]);

  const seoTitle = activeQuery.trim() ? `Search "${activeQuery}" - ${APP_NAME}` : `Search - ${APP_NAME}`;
  const seoDescription = activeQuery.trim() ? `Search results for "${activeQuery}" on ${APP_NAME}.` : `Search on ${APP_NAME}.`;

  return (
    <Screen contentContainerStyle={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SeoHead title={seoTitle} description={seoDescription} />

      {!activeQuery.trim() ? (
        <View style={{ flex: isDesktop ? 0 : 1, width: '100%', alignSelf: 'center' }}>
          {isDesktop ? (
            <View style={{ width: '100%', alignItems: 'center' }}>
              <View style={{ width: '100%' }}>
                {headerComponent}
                <TrendingTopics onTopicPress={handleTopicPress} />
                <SuggestedProfiles variant="list" limit={5} />
              </View>
            </View>
          ) : (
            <FlatList
              data={['settings']} // Dummy data required
              scrollEnabled={true}
              renderItem={() => (
                <View style={Platform.OS === 'web' ? { width: '100%', alignItems: 'center' } : undefined}>
                  <View style={Platform.OS === 'web' ? { width: '100%' } : undefined}>
                    <TrendingTopics onTopicPress={handleTopicPress} />
                    <SuggestedProfiles variant="list" limit={5} />
                  </View>
                </View>
              )}
              ListHeaderComponent={headerComponent}
            />
          )}
        </View>
      ) : (
        <SearchResults
          query={activeQuery}
          filter={selectedFilter}
          onProfilePress={handleProfilePress}
          ListHeaderComponent={headerComponent}
        />
      )}
    </Screen>
  );
};



export default SearchScreen;
