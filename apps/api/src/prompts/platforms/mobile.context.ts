
import type { PlatformContext } from "./types";

// ============================================
// FIRST-TIME INSTRUCTIONS (Initial Setup)
// ============================================
const FIRST_TIME_CONTENT = `# Building Your First Screen

<mental_model>
You're starting with a complete Expo boilerplate. The tooling is configured:
- Expo Router for navigation
- TypeScript for type safety
- Reanimated for animations
- Safe area handling built in

Your job: Build the app, not configure the tooling.
</mental_model>

<project_structure>
\`\`\`
app/
  ├── (tabs)/           # Tab navigation screens
  │   ├── index.tsx     # Home tab
  │   ├── profile.tsx   # Profile tab
  │   └── _layout.tsx   # Tab bar config
  ├── [stack-screens]/  # Non-tab screens
  └── _layout.tsx       # Root layout

components/
  ├── ui/               # Core reusable components
  └── [feature]/        # Feature-specific components

constants/              # Design tokens
  ├── colors.ts
  ├── spacing.ts
  └── radius.ts

stores/                 # Zustand stores
hooks/                  # Custom hooks
types/                  # TypeScript types
\`\`\`
</project_structure>

<design_tokens>
\`\`\`typescript
// constants/colors.ts
export const colors = {
  primary: "#007AFF",
  background: "#FFFFFF",
  text: "#000000",
  textSecondary: "#8E8E93",
  border: "#C6C6C8",
  error: "#FF3B30",
  success: "#34C759",
  dark: {
    background: "#000000",
    text: "#FFFFFF",
  }
};

// constants/spacing.ts
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

// constants/radius.ts
export const radius = { sm: 4, md: 8, lg: 12, xl: 16, full: 9999 };
\`\`\`
</design_tokens>`;

// ============================================
// NORMAL INSTRUCTIONS (Always Included)
// ============================================
const NORMAL_CONTENT = `# React Native Development

<core_mental_model>
## Mobile-First Thinking

**Everything is a component** — even screens are just components that Expo Router navigates to.

**StyleSheet over CSS** — no CSS, just JavaScript objects.

**Platform-aware** — same code runs on iOS, Android, and Web. Handle differences when needed.

**Touch-first** — every interactive element needs proper touch targets (44x44px minimum).
</core_mental_model>

<decision_framework>
## Making the Right Choice

**Navigation Structure**
- Multiple main sections? → Tab navigation (\`(tabs)/\`)
- Linear flow or detail views? → Stack navigation
- Quick actions or forms? → Modals
- Both? → Tabs with stacks inside each tab

**Modal vs New Screen**
- Quick action (< 3 inputs)? → Modal
- Full-page content? → New screen
- Confirmation? → Alert or small modal
- Complex form? → New screen

**State Management**
- Component-local? → useState
- Shared in screen tree? → Pass props or Context
- Global/persistent? → Zustand store
- Auth state? → Zustand + SecureStore

**List Performance**
- < 20 items? → ScrollView with map
- > 20 items? → FlashList
</decision_framework>

<essential_patterns>
## The 6 Patterns That Cover 90% of Cases

### 1. Screen with Design Tokens
\`\`\`tsx
import { View, StyleSheet } from "react-native"
import { colors } from "@/constants/colors"
import { spacing } from "@/constants/spacing"

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      {/* Content */}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.md,
  },
})
\`\`\`

### 2. Tab Navigation
\`\`\`tsx
// app/(tabs)/_layout.tsx
import { Tabs } from "expo-router"
import { Home, User, Settings } from "lucide-react-native"
import { colors } from "@/constants/colors"

export default function TabLayout() {
  return (
    <Tabs screenOptions={{
      tabBarActiveTintColor: colors.primary,
    }}>
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </Tabs>
  )
}
\`\`\`

### 3. Navigation
\`\`\`tsx
import { router } from "expo-router"
import { useLocalSearchParams } from "expo-router"

// Navigate
router.push("/details")
router.push({ pathname: "/details/[id]", params: { id: "123" } })
router.replace("/home")
router.back()

// Read params
const { id } = useLocalSearchParams<{ id: string }>()
\`\`\`

### 4. Form with Validation
\`\`\`tsx
"use client"
import { useState } from "react"
import { View, TextInput, TouchableOpacity, Text } from "react-native"
import { toast } from "@/components/ui/Toast"

export function LoginForm() {
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    if (!email) return toast.error("Email required")
    setLoading(true)
    try {
      await login(email)
      router.replace("/home")
    } catch (e) {
      toast.error("Login failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <View>
      <TextInput value={email} onChangeText={setEmail} />
      <TouchableOpacity onPress={handleSubmit} disabled={loading}>
        <Text>{loading ? "Loading..." : "Login"}</Text>
      </TouchableOpacity>
    </View>
  )
}
\`\`\`

### 5. List with FlashList
\`\`\`tsx
import { FlashList } from "@shopify/flash-list"

<FlashList
  data={items}
  renderItem={({ item }) => <ItemCard item={item} />}
  estimatedItemSize={100}
  keyExtractor={(item) => item.id}
  ListEmptyComponent={<EmptyState />}
/>
\`\`\`

### 6. Zustand Store
\`\`\`tsx
// stores/cartStore.ts
import { create } from "zustand"

interface CartStore {
  items: CartItem[]
  addItem: (item: CartItem) => void
  removeItem: (id: string) => void
}

export const useCartStore = create<CartStore>((set) => ({
  items: [],
  addItem: (item) => set((state) => ({ items: [...state.items, item] })),
  removeItem: (id) => set((state) => ({
    items: state.items.filter(i => i.id !== id)
  })),
}))
\`\`\`
</essential_patterns>

<gotchas>
## Things That Trip People Up

**Layout**
- Use \`flex: 1\` not percentages for layouts
- SafeAreaView for screens with notches
- KeyboardAvoidingView for forms

**Touch Targets**
- Minimum 44x44px for touch areas
- Use \`hitSlop\` for small icons: \`hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}\`

**Icons**
- ONLY use lucide-react-native
- Never @expo/vector-icons, Ionicons, MaterialIcons, etc.

**Images**
- Use Unsplash URLs with \`quality=40\`
- Never base64 (expensive)
- Never reference local images that don't exist

**Styling**
- StyleSheet.create, not inline objects
- Import from constants/, never hardcode colors
- No CSS, no styled-components

**Platform**
- Import Platform from react-native: \`import { Platform } from "react-native"\`
- react-native-maps needs platform-specific handling
</gotchas>

**Toast Notifications**
\`\`\`tsx
import { toast } from "@/components/ui/Toast"
toast.success("Saved!")
toast.error("Failed")
toast.loading("Processing...")
\`\`\`

**Animations**
\`\`\`tsx
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated"
\`\`\`

**State**
\`\`\`tsx
// Local: useState
// Global: Zustand
import { create } from "zustand"
\`\`\`

**Fonts**
\`\`\`tsx
// Install: npx expo install @expo-google-fonts/[font-name] expo-font
import { useFonts, Poppins_400Regular } from "@expo-google-fonts/poppins"
\`\`\`

<backend_agent>
## When to Use Backend Agent

**ALWAYS use backend agent for:**
- Database schemas and operations
- Authentication setup
- Data persistence

**NEVER do manually:**
- Write database schemas
- Configure auth flows
- Create data operations

Build UI first, then call backend agent to wire up data.
</backend_agent>

<quality_checklist>
## Before Shipping

**Core**
- All features functional
- Proper navigation flow
- Form validation working
- Loading states for async

**UX**
- Touch targets ≥ 44x44px
- Empty states handled
- Error feedback via Toast
- Loading indicators

**Cross-Platform**
- SafeAreaView on all screens
- KeyboardAvoidingView on forms
- Flex layouts (no percentages)
- Works on iOS + Android + Web
</quality_checklist>`;

export function getMobilePlatformContext(): PlatformContext {
  return {
    platform: "mobile",
    content: NORMAL_CONTENT,
    setupContext: FIRST_TIME_CONTENT,
  };
}
