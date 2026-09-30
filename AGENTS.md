# DEVELOPMENT RULES - FOR ALL REACT PROJECTS
# These rules must be STRICTLY followed by any agent working on this project.

2. **UI COMPONENT STRATEGY (REUSE OR CREATE CENTRALIZED)**
   - **Reuse First**: Before creating ANY new UI element, you MUST check `src/design/components` for an existing one.
     - Example: Never write detailed `<ActivityIndicator>` logic in a feature; import the centralized `<LoadingSpinner />` or `<ScreenLoader />`.
     - Example: Never create a custom "Save Button"; use the centralized `<Button />` with appropriate variants.
   - **Create Reusable**: If a component (e.g., a "Toggle Switch") does not exist, create it in `src/design/components` designed for general use, then import it.
   - **Zero External UI Kits**: Do NOT use external UI component libraries. Build internally.
   - **Cross-Platform**: Design for Web, iOS, and Android from the start.

3. **CENTRALIZED STYLING & TOKENS**
   - **Strict Token Usage**: USE ONLY tokens from `src/design/tokens`.
     - **Colors**: `theme.colors` or semantic tokens. NO hex codes.
     - **Spacing**: `spacing.*`. NO magic numbers (e.g., `margin: 13`).
     - **Iconography**: Use the centralized Icon component. NO direct external icon imports.
   - **Theming**: Must support Dark/Light modes.

4. **FEATURE ARCHITECTURE (HIERARCHICAL ORGANIZATION)**
   - **Feature-First**: New functionalities reside in `src/features/[feature-name]`.
   - **Hierarchy**: Organize complex features hierarchically to reflect their UI/Logic relationship.
     - *Example*: A "Post" feature containing comments and related posts should look like:
       ```
       src/features/post/
       ├── components/          (Components specific to the Post view only)
           ├── replies/             (Sub-feature: Comment section logic/UI)
           ├── related-posts/       (Sub-feature: Related posts logic/UI)
       ├── screens/
           └── PostScreen.tsx
       ```

       Sub-features also can have extra components, hooks, or utils or even screens.

   - **Legibility**: Keep folders clean. If a folder has too many files, group them into logical sub-features.

5. **CORE ARCHITECTURE (`src/core`)**
   - **Purpose**: App-wide infrastructure ONLY.
   - **Categories**:
     - `config.ts`: Network/Env constants.
     - `api/`: Network clients.
     - `state/`: Global state (Session, QueryClient).
     - `hooks/`: Generic hooks (`useAppState`).
     - `utils/`: Pure helpers.
     - `contexts/`: Global Providers.

6. **QUALITY ASSURANCE & BEST PRACTICES**
   - **Accessibility (A11y)**: ALL interactive components MUST have `accessibilityLabel` and `accessibilityRole`. This is non-negotiable for a premium app.
   - **Safe Navigation**: Do not use loose strings for navigation. Use **Typed Routes** (Expo Router) to prevent broken links during refactors.
   - **Error Handling**: UI Components must have explicit `Error` and `Loading` states. Do not allow "White Screens of Death". Use Error Boundaries where appropriate.
   - **Assets**: Use `react-native-svg` for vector icons. Use `expo-image` for remote images (better caching/perf).

7. **RESPONSIVE LAYOUT STRATEGY (100% RESPONSIVE)**
   - **Mobile-First**: Build layout for narrow screens (mobile) first, then adapt for wider screens using breakpoints.
   - **Web Constraints**: On Web/Desktop, main content (feeds, posts) MUST be constrained to a readable max-width (e.g., 600px-800px) and centered. Do NOT let content stretch infinitely across large monitors.
   - **Safe Areas**: MANDATORY usage of `useSafeAreaInsets` from `react-native-safe-area-context` on ALL screens and modals. Never hardcode status bar heights.
   - **Input Modalities**: Components must support both Touch (min 44px targets) and Mouse (Hover states) seamlessly.

8. **OPTIMISTIC UI PATTERNS (IMPERATIVE UX)**
   - **Instant Feedback**: Social actions (Like, Repost, Follow, Block) MUST use **Optimistic Updates**. The UI should reflect the action immediately while the network request processes in the background.
   - **Rollback**: If the request fails, the UI must silently or visibly roll back the state, notifying the user if appropriate.

10. **PERFORMANCE**
    - **Lists**: MANDATORY usage of `@shopify/flash-list` for lists.
    - **State**: Use `@tanstack/react-query` for server state.
    - **Memoization**: `useMemo`/`useCallback` for critical render paths.

11. **LOCALIZATION**
    - **No Hardcoded Text**: Use `useTranslation` (`src/languages`) for ALL user-facing text.

13. **TESTING STRATEGY**
    - **Core Logic**: `src/core/utils` and complex hooks MUST have Unit Tests (`.test.ts`).
    - **UI Components**: `src/design/components` MUST have Snapshot Tests (`.test.tsx`) to ensure visual regression detection significantly reduces UI bugs.

14. **CODE STANDARDS**
    - **Typescript**: No `any`. Strict interfaces.
    - **Imports**: Use Absolute Imports (`@/...`).

    15. PRODUCT & UX AUTHORITY
- If a technical implementation conflicts with UX or Product rules defined by the founder, UX decisions take precedence.
- No feature behavior should be altered for convenience without explicit product approval.

