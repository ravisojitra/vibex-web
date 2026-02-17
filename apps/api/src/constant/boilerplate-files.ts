export const BOILERPLATE_FILES = {
    'database': {
        'web-full-stack': [
            {
                path: "lib/supabase/client.ts",
                code: `import { createBrowserClient } from "@supabase/ssr";
import { Database } from "./database.types";

export function createClient() {
    return createBrowserClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    );
}
`
            },
            {
                path: "lib/supabase/server.ts",
                code: `import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { Database } from "./database.types";

export async function createClient() {
    const cookieStore = await cookies();

    return createServerClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        {
            cookies: {
                getAll() {
                    return cookieStore.getAll();
                },
                setAll(cookiesToSet) {
                    try {
                        cookiesToSet.forEach(({ name, value, options }) =>
                            cookieStore.set(name, value, options),
                        );
                    } catch {
                        // The 'setAll' method was called from a Server Component.
                        // This can be ignored if you have proxy refreshing
                        // user sessions.
                    }
                },
            },
        },
    );
}
    /**
 * Server-side helper to get the current authenticated user
 * Use this in Server Components and Server Actions to check authentication
 * 
 * @returns User object if authenticated, null if not
 * 
 * @example
 * \`\`\`typescript
 * // In a Server Component
 * import { getUser } from '@/lib/supabase/server';
 * 
 * export default async function ProtectedPage() {
 *   const user = await getUser();
 *   if (!user) {
 *     redirect('/login');
 *   }
 *   return <div>Welcome {user.email}</div>;
 * }
 * \`\`\`
 * 
 * @example
 * \`\`\`typescript
 * // In a Server Action
 * import { getUser } from '@/lib/supabase/server';
 * 
 * export async function protectedAction() {
 *   const user = await getUser();
 *   if (!user) {
 *     throw new Error('Unauthorized');
 *   }
 *   // Proceed with authenticated operation
 * }
 * \`\`\`
 */
export async function getUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

/**
 * Server-side helper to get the current session
 * Use this when you need full session details (access token, refresh token, etc.)
 * 
 * @returns Session object if authenticated, null if not
 */
export async function getSession() {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}
`
            },
            {
                path: "lib/supabase/database.types.ts",
                code: `export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
        [key: string]: {
            Row: {
                [key: string]: any;
            }
            Insert: {
                [key: string]: any;
            }
            Update: {
                [key: string]: any;
            }
            Relationships: []
        }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

`
            }
        ],
        'mobile-full-stack': [
            {
                path: "lib/supabase.ts",
                code: `import { createClient } from '@supabase/supabase-js';
import { Database } from '@/types/database.types';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Custom storage adapter for React Native
const ExpoSecureStoreAdapter = {
  getItem: (key: string) => {
    if (Platform.OS === 'web') {
      return localStorage.getItem(key);
    }
    return SecureStore.getItemAsync(key);
  },
  setItem: (key: string, value: string) => {
    if (Platform.OS === 'web') {
      localStorage.setItem(key, value);
      return;
    }
    SecureStore.setItemAsync(key, value);
  },
  removeItem: (key: string) => {
    if (Platform.OS === 'web') {
      localStorage.removeItem(key);
      return;
    }
    SecureStore.deleteItemAsync(key);
  },
};

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});`
            },
            {
                path: "supabase/storage.ts",
                code: `import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { decode } from 'base64-arraybuffer';
import { supabase } from '@/supabase/client';

//Upload a file from a URI (local file path or remote URL)
export async function uploadFromUri(
    bucketName: string,
    filePath: string,
    uri: string,
    contentType?: string,
    options?: { upsert?: boolean; }
) {
    try {
        if (Platform.OS === 'web') {
            const response = await fetch(uri);
            const blob = await response.blob();

            const { data, error } = await supabase.storage
                .from(bucketName)
                .upload(filePath, blob, {
                    contentType: contentType || blob.type,
                    upsert: options?.upsert ?? false,
                    cacheControl: '3600',
                });

            if (error) throw error;
            return { path: data?.path };
        }
        if (uri.startsWith('http')) {
            const downloadResult = await FileSystem.downloadAsync(uri, FileSystem.documentDirectory + 'tempFile');
            uri = downloadResult.uri;
        }
        const fileBase64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
        const fileArrayBuffer = decode(fileBase64);

        const { data, error } = await supabase.storage
            .from(bucketName)
            .upload(filePath, fileArrayBuffer, {
                contentType: contentType || getContentTypeFromUri(uri),
                upsert: options?.upsert ?? false,
                cacheControl: '3600',
            });
        if (error) throw error;
        return { path: data?.path };
    } catch (error) {
        throw error;
    }
}

//Upload a file from a base64 string
export async function uploadFromBase64(
    bucketName: string,
    filePath: string,
    base64Data: string,
    contentType: string,
    options?: { upsert?: boolean; }
) {
    try {
        const { data, error } = await supabase.storage
            .from(bucketName)
            .upload(filePath, decode(base64Data), {
                contentType,
                upsert: options?.upsert ?? false,
                cacheControl: '3600',
            });
        if (error) throw error;
        return { path: data?.path };
    } catch (error) {
        throw error;
    }
}

// Helper for media permissions
export async function _checkPermission(permissionType: 'camera' | 'mediaLibrary') {
    if (Platform.OS === 'web') return true;

    const permissionMethod = permissionType === 'camera'
        ? ImagePicker.requestCameraPermissionsAsync
        : ImagePicker.requestMediaLibraryPermissionsAsync;

    const { status } = await permissionMethod();
    if (status !== 'granted') {
        throw new Error(\`Permission to access \${permissionType} was denied\`);
    }
    return true;
}

// Helper for processing and uploading media
export async function _processAndUploadMedia(
    bucketName: string,
    result: ImagePicker.ImagePickerResult,
    filePath: string,
    options?: { upsert?: boolean; }
) {
    if (result.canceled) throw new Error('Operation was canceled');

    const asset = result.assets[0];
    const finalFilePath = filePath.includes('.')
        ? filePath
        : \`\${filePath}.\${getFileExtensionFromUri(asset.uri)}\`;

    const uploadResult = await uploadFromUri(
        bucketName,
        finalFilePath,
        asset.uri,
        getContentTypeFromUri(asset.uri),
        { upsert: options?.upsert ?? false }
    );

    return {
        ...uploadResult,
        width: asset.width,
        height: asset.height,
        type: asset.type,
    };
}

//Pick an image from the device and upload it
export async function pickAndUploadImage(
    bucketName: string,
    filePath: string,
    options?: {
        mediaTypes?: ImagePicker.MediaTypeOptions;
        allowsEditing?: boolean;
        quality?: number;
        aspect?: [number, number];
        upsert?: boolean;
    }
) {
    try {
        await _checkPermission('mediaLibrary');
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: options?.mediaTypes || ImagePicker.MediaTypeOptions.Images,
            allowsEditing: options?.allowsEditing ?? true,
            quality: options?.quality ?? 0.8,
            aspect: options?.aspect,
            base64: false,
        });
        return _processAndUploadMedia(bucketName, result, filePath, options);
    } catch (error) {
        throw error;
    }
}

//Take a photo with the camera and upload it
export async function takePhotoAndUpload(
    bucketName: string,
    filePath: string,
    options?: {
        allowsEditing?: boolean;
        quality?: number;
        aspect?: [number, number];
        upsert?: boolean;
    }
) {
    try {
        await _checkPermission('camera');
        const result = await ImagePicker.launchCameraAsync({
            allowsEditing: options?.allowsEditing ?? true,
            quality: options?.quality ?? 0.8,
            aspect: options?.aspect,
            base64: false,
        });
        return _processAndUploadMedia(bucketName, result, filePath, options);
    } catch (error) {
        throw error;
    }
}

//Pick a document from the device and upload it
export async function pickAndUploadDocument(
    bucketName: string,
    filePath: string,
    options?: {
        type?: string[];
        upsert?: boolean;
    }
) {
    try {
        const result = await DocumentPicker.getDocumentAsync({
            type: options?.type || ['*/*'],
            copyToCacheDirectory: true,
        });
        if (result.canceled) throw new Error('Document picking was canceled');

        const asset = result.assets[0];
        const finalFilePath = filePath.includes('.')
            ? filePath
            : \`\${filePath}.\${getFileExtensionFromUri(asset.uri)}\`;
        const uploadResult = await uploadFromUri(
            bucketName,
            finalFilePath,
            asset.uri,
            asset.mimeType,
            { upsert: options?.upsert ?? false }
        );

        return {
            ...uploadResult,
            name: asset.name,
            size: asset.size,
            type: asset.mimeType,
        };
    } catch (error) {
        throw error;
    }
}

//Download a file from storage to the local filesystem
export async function downloadFile(imageFullPath: string, localUri?: string) {
    try {
        const fileExtension = getFileExtensionFromUri(imageFullPath);
        const finalLocalUri = localUri || \`\${FileSystem.documentDirectory}\${Date.now()}.\${fileExtension}\`;

        return (await FileSystem.downloadAsync(imageFullPath, finalLocalUri))?.uri;
    } catch (error) {
        throw error;
    }
}

//Delete a file from storage
export async function deleteFile(bucketName: string, filePath: string) {
    try {
        const { error } = await supabase.storage.from(bucketName).remove([filePath]);
        if (error) throw error;
        return { success: true };
    } catch (error) {
        throw error;
    }
}

//Delete multiple files from storage
export async function deleteFiles(bucketName: string, filePaths: string[]) {
    try {
        const { error } = await supabase.storage.from(bucketName).remove(filePaths);
        if (error) throw error;
        return { success: true };
    } catch (error) {
        throw error;
    }
}

//List all files in a directory
export async function listFiles(
    bucketName: string,
    path: string = '',
    options?: {
        limit?: number;
        offset?: number;
        sortBy?: { column: string; order: 'asc' | 'desc' };
    }
) {
    try {
        const { data, error } = await supabase.storage
            .from(bucketName)
            .list(path, {
                limit: options?.limit ?? 100,
                offset: options?.offset ?? 0,
                sortBy: options?.sortBy,
            });

        if (error) throw error;
        return data || [];
    } catch (error) {
        throw error;
    }
}

//Get a public URL for a file
export function getPublicUrl(
    bucketName: string,
    filePath: string,
    options?: {
        download?: boolean;
        transform?: {
            width?: number;
            height?: number;
            resize?: 'cover' | 'contain' | 'fill';
            format?: 'origin';
            quality?: number;
        };
    }
) {
    try {
        let urlParams = {};
        if (options?.transform) {
            urlParams = { transform: options.transform, download: options.download };
        } else if (options?.download) {
            urlParams = { download: true };
        }

        const { data } = supabase.storage.from(bucketName).getPublicUrl(filePath, urlParams);
        return data.publicUrl;
    } catch (error) {
        throw error;
    }
}

//Create a signed URL for temporary access to a file
export async function getSignedUrl(bucketName: string, filePath: string, expiresIn: number = 60) {
    try {
        const { data, error } = await supabase.storage.from(bucketName).createSignedUrl(filePath, expiresIn);

        if (error) throw error;
        return data?.signedUrl;
    } catch (error) {
        throw error;
    }
}

//Move a file to a new location
export async function moveFile(bucketName: string, fromPath: string, toPath: string) {
    try {
        const { error } = await supabase.storage.from(bucketName).move(fromPath, toPath);
        if (error) throw error;
        return { success: true };
    } catch (error) {
        throw error;
    }
}

//Copy a file to a new location
export async function copyFile(bucketName: string, fromPath: string, toPath: string) {
    try {
        const { error } = await supabase.storage.from(bucketName).copy(fromPath, toPath);
        if (error) throw error;
        return { success: true };
    } catch (error) {
        throw error;
    }
}

//Get the content type from a URI
export function getContentTypeFromUri(uri: string): string {
    const extension = getFileExtensionFromUri(uri).toLowerCase();
    const mimeTypes: Record<string, string> = {
        jpeg: 'image/jpeg', jpg: 'image/jpeg', png: 'image/png',
        pdf: 'application/pdf', doc: 'application/msword',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xls: 'application/vnd.ms-excel',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        txt: 'text/plain', mp3: 'audio/mpeg', mp4: 'video/mp4',
        mov: 'video/quicktime', zip: 'application/zip',
    };
    return mimeTypes[extension] || 'application/octet-stream';
}

export function getFileExtensionFromUri(uri: string): string {
    return uri.split('.').pop() || '';
}`
            }
        ]
    }
}

// load below files to make visual inspector, error boundary, router watchers work
export const BASE_FILES = {
    "web": [
        {
            path: "components/FlexAppVisualInspector.tsx",
            code: `"use client";

import { useEffect, useReducer, useRef, useCallback } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────
const CHANNEL = "FLEXAPP_INSPECTOR" as const;
const STORAGE_KEY = "flex_inspector_active" as const;
const SELECTED_KEY = "flex_selected_element" as const;
const DATA_ATTR = "data-flex-loc" as const;
const OVERLAY_PADDING = 4;
const MAX_SELECTIONS = 5;

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
interface Rect {
    top: number;
    left: number;
    width: number;
    height: number;
}

interface ElementInfo {
    id: string;
    tag: string;
    rect: Rect;
    editable: boolean;
    styles: ComputedStyles;
    className: string;
    src?: string;
}

interface ComputedStyles {
    fontSize: string;
    color: string;
    fontWeight: string;
    fontFamily: string;
    fontStyle: string;
    textAlign: string;
    textDecoration: string;
    lineHeight: string;
    letterSpacing: string;
    backgroundColor: string;
    backgroundImage: string;
    borderRadius: string;
    opacity: string;
    padding: string;
    margin: string;
    display: string;
    flexDirection: string;
    alignItems: string;
    justifyContent: string;
    gap: string;
    width: string;
    height: string;
}

interface SourceLocation {
    file: string;
    line: number;
    col: number;
}

// Inbound messages (from parent)
type InboundMessage =
    | { channel: typeof CHANNEL; action: "ACTIVATE"; value: boolean }
    | { channel: typeof CHANNEL; action: "HOVER_ELEMENT"; elementId: string | null }
    | { channel: typeof CHANNEL; action: "SCROLL_BY"; dx: number; dy: number }
    | { channel: typeof CHANNEL; action: "APPLY_STYLES"; elementId: string; styles: Record<string, string> }
    | { channel: typeof CHANNEL; action: "APPLY_IMAGE"; elementId: string; src: string }
    | { channel: typeof CHANNEL; action: "PREVIEW_FONT"; elementId: string; font: string }
    | { channel: typeof CHANNEL; action: "CLEAR_STYLES"; elementId: string }
    | { channel: typeof CHANNEL; action: "RESIZE"; elementId: string; width: number; height: number }
    | { channel: typeof CHANNEL; action: "REMOVE_SELECTED"; elementId: string };

// Outbound messages (to parent)
type OutboundMessage =
    | { channel: typeof CHANNEL; event: "READY" }
    | { channel: typeof CHANNEL; event: "MODE_CHANGED"; active: boolean }
    | { channel: typeof CHANNEL; event: "HOVER"; element: ElementInfo | null }
    | { channel: typeof CHANNEL; event: "SELECT"; elements: ElementInfo[]; position: { x: number; y: number } }
    | { channel: typeof CHANNEL; event: "DESELECT" }
    | { channel: typeof CHANNEL; event: "TEXT_EDIT"; elementId: string; before: string; after: string; source: SourceLocation }
    | { channel: typeof CHANNEL; event: "STYLE_COMMIT"; elementId: string; styles: Record<string, string>; source: SourceLocation; className: string }
    | { channel: typeof CHANNEL; event: "IMAGE_COMMIT"; elementId: string; before: string; after: string; source: SourceLocation }
    | { channel: typeof CHANNEL; event: "RESIZE_COMMIT"; elementId: string; width: string; height: string; source: SourceLocation }
    | { channel: typeof CHANNEL; event: "POSITION_UPDATE"; elementId: string; rect: Rect }
    | { channel: typeof CHANNEL; event: "SCROLL_START" }
    | { channel: typeof CHANNEL; event: "SCROLL_END" };

// State
interface SelectedElement {
    id: string;
    rect: Rect;
    tag: string;
    element: HTMLElement;
}

interface InspectorState {
    active: boolean;
    hoveredId: string | null;
    hoveredRect: Rect | null;
    hoveredTag: string | null;
    selectedElements: SelectedElement[];
    isScrolling: boolean;
    isResizing: boolean;
    resizeHandle: string | null;
}

type Action =
    | { type: "SET_ACTIVE"; value: boolean }
    | { type: "SET_HOVER"; id: string | null; rect: Rect | null; tag: string | null }
    | { type: "ADD_SELECTED"; selected: SelectedElement }
    | { type: "REMOVE_SELECTED"; elementId: string }
    | { type: "CLEAR_SELECTIONS" }
    | { type: "UPDATE_SELECTED_RECTS" }
    | { type: "SET_SCROLLING"; value: boolean }
    | { type: "SET_RESIZING"; value: boolean; handle: string | null }
    | { type: "CLEAR_HOVER" };

// ─────────────────────────────────────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────────────────────────────────────
const isEmbedded = (): boolean => {
    try {
        return window.self !== window.top;
    } catch {
        return true;
    }
};

const emit = (() => {
    let lastPayload = "";
    return (msg: OutboundMessage) => {
        const json = JSON.stringify(msg);
        if (json === lastPayload) return;
        lastPayload = json;
        window.parent.postMessage(msg, "*");
    };
})();

const padRect = (r: DOMRect): Rect => ({
    top: r.top - OVERLAY_PADDING,
    left: r.left - OVERLAY_PADDING,
    width: r.width + OVERLAY_PADDING * 2,
    height: r.height + OVERLAY_PADDING * 2,
});

const parseLocation = (id: string): SourceLocation | null => {
    const parts = id.split(":");
    if (parts.length < 3) return null;
    const col = parseInt(parts.pop()!, 10);
    const line = parseInt(parts.pop()!, 10);
    const file = parts.join(":");
    if (isNaN(line) || isNaN(col)) return null;
    return { file, line, col };
};

const normalizeStyleValue = (prop: string, val: string): string => {
    if (prop === "backgroundColor" && (val === "rgba(0, 0, 0, 0)" || val === "transparent")) return "transparent";
    if (prop === "backgroundImage" && val === "none") return "none";
    if (prop === "textDecoration" && val.includes("none")) return "none";
    if (prop === "fontStyle" && val === "normal") return "normal";
    if (prop === "opacity" && val === "1") return "1";
    if ((prop.includes("padding") || prop.includes("margin")) && (val === "0px" || val === "0")) return "0";
    if (prop === "borderRadius" && val === "0px") return "0";
    if (prop === "letterSpacing" && (val === "normal" || val === "0px")) return "normal";
    if (prop === "gap" && (val === "normal" || val === "0px")) return "0";
    return val;
};

const getComputedStyles = (el: HTMLElement): ComputedStyles => {
    const cs = window.getComputedStyle(el);
    const get = (p: string) => normalizeStyleValue(p, cs.getPropertyValue(p.replace(/([A-Z])/g, "-$1").toLowerCase()));
    return {
        fontSize: get("fontSize"),
        color: get("color"),
        fontWeight: get("fontWeight"),
        fontFamily: get("fontFamily"),
        fontStyle: get("fontStyle"),
        textAlign: get("textAlign"),
        textDecoration: get("textDecoration"),
        lineHeight: get("lineHeight"),
        letterSpacing: get("letterSpacing"),
        backgroundColor: get("backgroundColor"),
        backgroundImage: get("backgroundImage"),
        borderRadius: get("borderRadius"),
        opacity: get("opacity"),
        padding: \`\${get("paddingTop")} \${get("paddingRight")} \${get("paddingBottom")} \${get("paddingLeft")}\`,
        margin: \`\${get("marginTop")} \${get("marginRight")} \${get("marginBottom")} \${get("marginLeft")}\`,
        display: get("display"),
        flexDirection: get("flexDirection"),
        alignItems: get("alignItems"),
        justifyContent: get("justifyContent"),
        gap: get("gap"),
        width: get("width"),
        height: get("height"),
    };
};

const canEditText = (el: HTMLElement): boolean => {
    const tag = el.tagName.toLowerCase();
    const editableTags = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "span", "div", "li", "a", "button", "label", "td", "th"];
    if (el.contentEditable === "true" || tag === "input" || tag === "textarea") return true;
    if (!editableTags.includes(tag) || !el.textContent?.trim()) return false;
    const hasDirectText = Array.from(el.childNodes).some(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    return el.childElementCount === 0 || (el.childElementCount <= 1 && hasDirectText);
};

const getDirectText = (el: HTMLElement): string => {
    let txt = "";
    for (const n of el.childNodes) {
        if (n.nodeType === Node.TEXT_NODE) txt += n.textContent || "";
    }
    return txt;
};

const normalizeImgSrc = (src: string): string => {
    if (!src) return "";
    try {
        const url = new URL(src, location.origin);
        if (url.pathname === "/_next/image") {
            const real = url.searchParams.get("url");
            if (real) return decodeURIComponent(real);
        }
        return url.href;
    } catch {
        return src;
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// Reducer
// ─────────────────────────────────────────────────────────────────────────────
const initialState: InspectorState = {
    active: false,
    hoveredId: null,
    hoveredRect: null,
    hoveredTag: null,
    selectedElements: [],
    isScrolling: false,
    isResizing: false,
    resizeHandle: null,
};

function reducer(state: InspectorState, action: Action): InspectorState {
    switch (action.type) {
        case "SET_ACTIVE":
            return { ...state, active: action.value };
        case "SET_HOVER":
            return { ...state, hoveredId: action.id, hoveredRect: action.rect, hoveredTag: action.tag };
        case "ADD_SELECTED":
            return { ...state, selectedElements: [...state.selectedElements, action.selected] };
        case "REMOVE_SELECTED":
            return { ...state, selectedElements: state.selectedElements.filter((sel) => sel.id !== action.elementId) };
        case "CLEAR_SELECTIONS":
            return { ...state, selectedElements: [] };
        case "UPDATE_SELECTED_RECTS":
            return {
                ...state,
                selectedElements: state.selectedElements.map((sel) => ({
                    ...sel,
                    rect: padRect(sel.element.getBoundingClientRect()),
                })),
            };
        case "SET_SCROLLING":
            return { ...state, isScrolling: action.value };
        case "SET_RESIZING":
            return { ...state, isResizing: action.value, resizeHandle: action.handle };
        case "CLEAR_HOVER":
            return { ...state, hoveredId: null, hoveredRect: null, hoveredTag: null };
        default:
            return state;
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────
export default function FlexVisualInspector() {
    const [state, dispatch] = useReducer(reducer, initialState, (init) => {
        if (typeof window !== "undefined") {
            const stored = localStorage.getItem(STORAGE_KEY);
            return { ...init, active: stored === "true" };
        }
        return init;
    });

    const activeRef = useRef(state.active);
    const selectedElRef = useRef<HTMLElement | null>(null);
    const editingElRef = useRef<HTMLElement | null>(null);
    const originalTextRef = useRef("");
    const originalSrcRef = useRef("");
    const appliedStylesRef = useRef<Map<string, Record<string, string>>>(new Map());
    const scrollTimeoutRef = useRef<number | null>(null);
    const resizeStartRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);

    // Sync active state
    useEffect(() => {
        activeRef.current = state.active;
        localStorage.setItem(STORAGE_KEY, String(state.active));
        emit({ channel: CHANNEL, event: "MODE_CHANGED", active: state.active });
    }, [state.active]);

    // Notify parent on mount if restored
    useEffect(() => {
        if (!isEmbedded()) return;
        emit({ channel: CHANNEL, event: "READY" });
        if (state.active) {
            emit({ channel: CHANNEL, event: "MODE_CHANGED", active: true });
        }
    }, []);

    // Build element info
    const buildElementInfo = useCallback((el: HTMLElement): ElementInfo => {
        const id = el.getAttribute(DATA_ATTR) || "";
        const tag = el.getAttribute("data-flex-name") || el.tagName.toLowerCase();
        const rect = padRect(el.getBoundingClientRect());
        const editable = canEditText(el);
        const styles = getComputedStyles(el);
        const className = el.className || "";
        const src = el.tagName.toLowerCase() === "img" ? (el as HTMLImageElement).src : undefined;
        return { id, tag, rect, editable, styles, className, src };
    }, []);

    // Handle element click
    const handleSelect = useCallback((el: HTMLElement, clickPos: { x: number; y: number }, currentSelections: SelectedElement[]) => {
        const info = buildElementInfo(el);

        // Check if already selected
        if (currentSelections.some(s => s.id === info.id)) {
            return;
        }

        // Check selection limit
        if (currentSelections.length >= MAX_SELECTIONS) {
            alert(\`Selection limit reached! You can only select up to \${MAX_SELECTIONS} elements.\`);
            return;
        }

        selectedElRef.current = el;

        const selected: SelectedElement = {
            id: info.id,
            rect: info.rect,
            tag: info.tag,
            element: el,
        };

        dispatch({ type: "ADD_SELECTED", selected });
        dispatch({ type: "CLEAR_HOVER" });

        // Get all selected elements including the new one
        const allSelected = [...currentSelections, selected];
        const allInfos = allSelected.map(s => buildElementInfo(s.element));

        // Persist selection
        localStorage.setItem(SELECTED_KEY, JSON.stringify({ ids: allSelected.map(s => s.id) }));

        emit({ channel: CHANNEL, event: "SELECT", elements: allInfos, position: clickPos });

        // Setup editing if text editable (only for last selected)
        if (info.editable && el.contentEditable !== "true") {
            originalTextRef.current = el.childElementCount > 0 ? getDirectText(el) : el.innerText;
            el.contentEditable = "true";
            editingElRef.current = el;

            // Protect child elements
            el.querySelectorAll("*").forEach((child) => {
                (child as HTMLElement).contentEditable = "false";
            });
        }

        // Track image src
        if (el.tagName.toLowerCase() === "img") {
            originalSrcRef.current = normalizeImgSrc((el as HTMLImageElement).src);
        }
    }, [buildElementInfo]);

    // Cleanup editing
    const cleanupEditing = useCallback(() => {
        const el = editingElRef.current;
        if (!el) return;

        const id = el.getAttribute(DATA_ATTR);
        if (!id) return;

        // Commit text changes
        const newText = el.childElementCount > 0 ? getDirectText(el) : el.innerText;
        if (newText !== originalTextRef.current) {
            const loc = parseLocation(id);
            if (loc) {
                emit({
                    channel: CHANNEL,
                    event: "TEXT_EDIT",
                    elementId: id,
                    before: originalTextRef.current,
                    after: newText,
                    source: loc,
                });
            }
        }

        // Commit styles
        const styles = appliedStylesRef.current.get(id);
        if (styles && Object.keys(styles).length > 0) {
            const loc = parseLocation(id);
            if (loc) {
                emit({
                    channel: CHANNEL,
                    event: "STYLE_COMMIT",
                    elementId: id,
                    styles,
                    source: loc,
                    className: el.className || "",
                });
            }
            appliedStylesRef.current.delete(id);
        }

        // Commit image changes
        if (el.tagName.toLowerCase() === "img") {
            const newSrc = normalizeImgSrc((el as HTMLImageElement).src);
            if (newSrc !== originalSrcRef.current && originalSrcRef.current) {
                const loc = parseLocation(id);
                if (loc) {
                    emit({
                        channel: CHANNEL,
                        event: "IMAGE_COMMIT",
                        elementId: id,
                        before: originalSrcRef.current,
                        after: newSrc,
                        source: loc,
                    });
                }
            }
        }

        // Restore element
        el.contentEditable = "false";
        el.querySelectorAll('[contenteditable="false"]').forEach((child) => {
            (child as HTMLElement).removeAttribute("contenteditable");
        });

        editingElRef.current = null;
        originalTextRef.current = "";
        originalSrcRef.current = "";
    }, []);

    // Deselect
    const handleDeselect = useCallback(() => {
        cleanupEditing();
        selectedElRef.current = null;
        dispatch({ type: "CLEAR_SELECTIONS" });
        localStorage.removeItem(SELECTED_KEY);
        emit({ channel: CHANNEL, event: "DESELECT" });
    }, [cleanupEditing]);

    // Pointer move handler
    useEffect(() => {
        if (!isEmbedded()) return;

        const onPointerMove = (e: PointerEvent) => {
            if (!activeRef.current || state.isResizing || state.isScrolling) return;

            const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>(\`[\${DATA_ATTR}]\`) ?? null;

            if (!hit) {
                if (state.hoveredId) {
                    dispatch({ type: "SET_HOVER", id: null, rect: null, tag: null });
                    emit({ channel: CHANNEL, event: "HOVER", element: null });
                }
                return;
            }

            const id = hit.getAttribute(DATA_ATTR);
            const isSelected = state.selectedElements.some(s => s.id === id);
            if (id === state.hoveredId || isSelected) return;

            const info = buildElementInfo(hit);
            dispatch({ type: "SET_HOVER", id: info.id, rect: info.rect, tag: info.tag });
            emit({ channel: CHANNEL, event: "HOVER", element: info });
        };

        const onPointerLeave = () => {
            if (!activeRef.current) return;
            dispatch({ type: "CLEAR_HOVER" });
            emit({ channel: CHANNEL, event: "HOVER", element: null });
        };

        document.addEventListener("pointermove", onPointerMove);
        document.addEventListener("pointerleave", onPointerLeave);
        return () => {
            document.removeEventListener("pointermove", onPointerMove);
            document.removeEventListener("pointerleave", onPointerLeave);
        };
    }, [state.hoveredId, state.selectedElements, state.isResizing, state.isScrolling, buildElementInfo]);

    // Click handler
    useEffect(() => {
        if (!isEmbedded()) return;

        const onClick = (e: MouseEvent) => {
            if (!activeRef.current) return;

            const target = e.target as HTMLElement;

            // Prevent link navigation
            const link = target.closest("a");
            if (link && !link.isContentEditable) {
                e.preventDefault();
                e.stopPropagation();
            }

            const hit = target.closest<HTMLElement>(\`[\${DATA_ATTR}]\`);
            if (!hit) {
                handleDeselect();
                return;
            }

            const id = hit.getAttribute(DATA_ATTR);
            const isAlreadySelected = state.selectedElements.some(s => s.id === id);
            if (isAlreadySelected) return; // Already selected

            // Cleanup previous editing
            cleanupEditing();

            handleSelect(hit, { x: e.clientX, y: e.clientY }, state.selectedElements);
        };

        document.addEventListener("click", onClick, true);
        return () => document.removeEventListener("click", onClick, true);
    }, [state.selectedElements, handleSelect, handleDeselect, cleanupEditing]);

    // Scroll tracking
    useEffect(() => {
        if (!isEmbedded()) return;

        const onScroll = () => {
            if (!activeRef.current) return;

            if (!state.isScrolling) {
                dispatch({ type: "SET_SCROLLING", value: true });
                emit({ channel: CHANNEL, event: "SCROLL_START" });
            }

            if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);

            scrollTimeoutRef.current = window.setTimeout(() => {
                dispatch({ type: "SET_SCROLLING", value: false });
                emit({ channel: CHANNEL, event: "SCROLL_END" });

                // Update selected rects
                dispatch({ type: "UPDATE_SELECTED_RECTS" });
            }, 150);
        };

        window.addEventListener("scroll", onScroll, true);
        return () => window.removeEventListener("scroll", onScroll, true);
    }, [state.isScrolling]);

    // Handle inbound messages
    useEffect(() => {
        if (!isEmbedded()) return;

        const onMessage = (e: MessageEvent<InboundMessage>) => {
            const msg = e.data;
            if (msg?.channel !== CHANNEL) return;

            switch (msg.action) {
                case "ACTIVATE":
                    dispatch({ type: "SET_ACTIVE", value: msg.value });
                    if (!msg.value) handleDeselect();
                    break;

                case "SCROLL_BY":
                    window.scrollBy({ left: msg.dx, top: msg.dy, behavior: "auto" });
                    break;

                case "APPLY_STYLES": {
                    const elements = document.querySelectorAll<HTMLElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    elements.forEach((el) => {
                        Object.entries(msg.styles).forEach(([prop, val]) => {
                            const cssProp = prop.replace(/([A-Z])/g, "-$1").toLowerCase();
                            el.style.setProperty(cssProp, val, "important");
                        });
                    });
                    // Track applied styles
                    const existing = appliedStylesRef.current.get(msg.elementId) || {};
                    appliedStylesRef.current.set(msg.elementId, { ...existing, ...msg.styles });

                    // Update rects
                    requestAnimationFrame(() => {
                        dispatch({ type: "UPDATE_SELECTED_RECTS" });
                    });
                    break;
                }

                case "APPLY_IMAGE": {
                    const img = document.querySelector<HTMLImageElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    if (img?.tagName.toLowerCase() === "img") {
                        img.removeAttribute("srcset");
                        img.src = msg.src;
                    }
                    break;
                }

                case "PREVIEW_FONT": {
                    const el = document.querySelector<HTMLElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    if (el) {
                        // Load font
                        const fontKey = msg.font.replace(/[\s']+/g, "+");
                        const link = document.createElement("link");
                        link.rel = "stylesheet";
                        link.href = \`https://fonts.googleapis.com/css2?family=\${fontKey}:wght@400;500;600;700&display=swap\`;
                        document.head.appendChild(link);

                        el.style.setProperty("font-family", msg.font, "important");
                    }
                    break;
                }

                case "CLEAR_STYLES": {
                    const el = document.querySelector<HTMLElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    if (el) {
                        el.removeAttribute("style");
                        appliedStylesRef.current.delete(msg.elementId);
                    }
                    break;
                }

                case "RESIZE": {
                    const el = document.querySelector<HTMLElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    if (el) {
                        el.style.setProperty("width", \`\${msg.width}px\`, "important");
                        el.style.setProperty("height", \`\${msg.height}px\`, "important");

                        // Track
                        const existing = appliedStylesRef.current.get(msg.elementId) || {};
                        appliedStylesRef.current.set(msg.elementId, {
                            ...existing,
                            width: \`\${msg.width}px\`,
                            height: \`\${msg.height}px\`,
                        });

                        // Update rects
                        requestAnimationFrame(() => {
                            dispatch({ type: "UPDATE_SELECTED_RECTS" });
                        });
                    }
                    break;
                }

                case "HOVER_ELEMENT": {
                    if (!msg.elementId) {
                        dispatch({ type: "CLEAR_HOVER" });
                        return;
                    }
                    const el = document.querySelector<HTMLElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    if (el) {
                        const info = buildElementInfo(el);
                        dispatch({ type: "SET_HOVER", id: info.id, rect: info.rect, tag: info.tag });
                    }
                    break;
                }

                case "REMOVE_SELECTED": {
                    // Clean up editing if this element is being edited
                    const removedElement = state.selectedElements.find(s => s.id === msg.elementId);
                    if (removedElement?.element === editingElRef.current) {
                        cleanupEditing();
                    }

                    dispatch({ type: "REMOVE_SELECTED", elementId: msg.elementId });

                    // Update localStorage
                    const remaining = state.selectedElements.filter(s => s.id !== msg.elementId);
                    if (remaining.length > 0) {
                        localStorage.setItem(SELECTED_KEY, JSON.stringify({ ids: remaining.map(s => s.id) }));
                    } else {
                        localStorage.removeItem(SELECTED_KEY);
                    }

                    // Emit updated selection
                    if (remaining.length > 0) {
                        const allInfos = remaining.map(s => buildElementInfo(s.element));
                        emit({ channel: CHANNEL, event: "SELECT", elements: allInfos, position: { x: 0, y: 0 } });
                    } else {
                        emit({ channel: CHANNEL, event: "DESELECT" });
                    }
                    break;
                }
            }
        };

        window.addEventListener("message", onMessage);
        return () => window.removeEventListener("message", onMessage);
    }, [handleDeselect, buildElementInfo, state.selectedElements, cleanupEditing]);

    // Keyboard handler
    useEffect(() => {
        if (!isEmbedded()) return;

        const onKeyDown = (e: KeyboardEvent) => {
            if (!activeRef.current) return;

            if (e.key === "Escape") {
                if (editingElRef.current) {
                    editingElRef.current.blur();
                    cleanupEditing();
                } else if (state.selectedElements.length > 0) {
                    handleDeselect();
                }
            }
        };

        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [state.selectedElements, cleanupEditing, handleDeselect]);

    // Resize handlers
    const onResizeStart = useCallback((e: React.MouseEvent, handle: string) => {
        if (!selectedElRef.current) return;
        e.preventDefault();
        e.stopPropagation();

        const rect = selectedElRef.current.getBoundingClientRect();
        resizeStartRef.current = { x: e.clientX, y: e.clientY, w: rect.width, h: rect.height };
        dispatch({ type: "SET_RESIZING", value: true, handle });
        dispatch({ type: "CLEAR_HOVER" });
    }, []);

    useEffect(() => {
        if (!state.isResizing || !resizeStartRef.current || !state.resizeHandle) return;

        const onMouseMove = (e: MouseEvent) => {
            if (!selectedElRef.current || !resizeStartRef.current) return;

            const dx = e.clientX - resizeStartRef.current.x;
            const dy = e.clientY - resizeStartRef.current.y;
            const handle = state.resizeHandle!;

            let w = resizeStartRef.current.w;
            let h = resizeStartRef.current.h;

            if (handle.includes("e")) w += dx;
            if (handle.includes("w")) w -= dx;
            if (handle.includes("s")) h += dy;
            if (handle.includes("n")) h -= dy;

            w = Math.max(20, w);
            h = Math.max(20, h);

            selectedElRef.current.style.setProperty("width", \`\${w}px\`, "important");
            selectedElRef.current.style.setProperty("height", \`\${h}px\`, "important");

            dispatch({ type: "UPDATE_SELECTED_RECTS" });
        };

        const onMouseUp = () => {
            if (selectedElRef.current) {
                const id = selectedElRef.current.getAttribute(DATA_ATTR);
                if (id) {
                    const cs = window.getComputedStyle(selectedElRef.current);
                    const loc = parseLocation(id);
                    if (loc) {
                        emit({
                            channel: CHANNEL,
                            event: "RESIZE_COMMIT",
                            elementId: id,
                            width: cs.width,
                            height: cs.height,
                            source: loc,
                        });
                    }
                }
            }
            dispatch({ type: "SET_RESIZING", value: false, handle: null });
            resizeStartRef.current = null;
        };

        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", onMouseUp);
        return () => {
            document.removeEventListener("mousemove", onMouseMove);
            document.removeEventListener("mouseup", onMouseUp);
        };
    }, [state.isResizing, state.resizeHandle]);

    // Prevent navigation in edit mode
    useEffect(() => {
        if (!state.active) return;

        const preventSubmit = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
        };

        document.addEventListener("submit", preventSubmit, true);
        return () => document.removeEventListener("submit", preventSubmit, true);
    }, [state.active]);

    // Don't render if not embedded or not active
    if (!state.active) return null;

    const resizeHandles = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];

    const getHandleStyle = (handle: string): React.CSSProperties => {
        const base: React.CSSProperties = {
            position: "absolute",
            width: 8,
            height: 8,
            background: "#3b82f6",
            border: "1px solid white",
            borderRadius: 2,
            zIndex: 10002,
        };

        const posMap: Record<string, React.CSSProperties> = {
            n: { top: -4, left: "50%", transform: "translateX(-50%)", cursor: "ns-resize" },
            ne: { top: -4, right: -4, cursor: "nesw-resize" },
            e: { top: "50%", right: -4, transform: "translateY(-50%)", cursor: "ew-resize" },
            se: { bottom: -4, right: -4, cursor: "nwse-resize" },
            s: { bottom: -4, left: "50%", transform: "translateX(-50%)", cursor: "ns-resize" },
            sw: { bottom: -4, left: -4, cursor: "nesw-resize" },
            w: { top: "50%", left: -4, transform: "translateY(-50%)", cursor: "ew-resize" },
            nw: { top: -4, left: -4, cursor: "nwse-resize" },
        };

        return { ...base, ...posMap[handle] };
    };

    return (
        <>
            {/* Hover overlay */}
            {state.hoveredRect && !state.selectedElements.some(s => s.id === state.hoveredId) && !state.isScrolling && (
                <div
                    style={{
                        position: "fixed",
                        top: state.hoveredRect.top,
                        left: state.hoveredRect.left,
                        width: state.hoveredRect.width,
                        height: state.hoveredRect.height,
                        border: "2px dashed #3b82f6",
                        background: "rgba(59, 130, 246, 0.08)",
                        pointerEvents: "none",
                        zIndex: 10000,
                        borderRadius: 4,
                    }}
                >
                    {state.hoveredTag && (
                        <span
                            style={{
                                position: "absolute",
                                top: -22,
                                left: 0,
                                background: "#3b82f6",
                                color: "white",
                                fontSize: 11,
                                padding: "2px 6px",
                                borderRadius: 3,
                                fontFamily: "system-ui, sans-serif",
                            }}
                        >
                            {state.hoveredTag}
                        </span>
                    )}
                </div>
            )}

            {/* Selected overlays */}
            {!state.isScrolling && state.selectedElements.map((selected, index) => (
                <div
                    key={selected.id}
                    style={{
                        position: "fixed",
                        top: selected.rect.top,
                        left: selected.rect.left,
                        width: selected.rect.width,
                        height: selected.rect.height,
                        border: "2px solid #3b82f6",
                        background: "rgba(59, 130, 246, 0.04)",
                        pointerEvents: "none",
                        zIndex: 10001 + index,
                        borderRadius: 4,
                    }}
                >
                    {selected.tag && (
                        <span
                            style={{
                                position: "absolute",
                                top: -22,
                                left: 0,
                                background: "#3b82f6",
                                color: "white",
                                fontSize: 11,
                                padding: "2px 6px",
                                borderRadius: 3,
                                fontFamily: "system-ui, sans-serif",
                                fontWeight: 500,
                            }}
                        >
                            {selected.tag} ({index + 1}/{state.selectedElements.length})
                        </span>
                    )}

                    {/* Resize handles - only show for last selected element */}
                    {index === state.selectedElements.length - 1 && resizeHandles.map((handle) => (
                        <div
                            key={handle}
                            style={{ ...getHandleStyle(handle), pointerEvents: "auto" }}
                            onMouseDown={(e) => onResizeStart(e, handle)}
                        />
                    ))}
                </div>
            ))}

            {/* Global styles for editing */}
            <style>{\`
        [contenteditable="true"]:focus {
          outline: none !important;
        }
        [contenteditable="true"]::selection {
          background: rgba(59, 130, 246, 0.3);
        }
      \`}</style>
      <style>{\`
        nextjs-portal {
          display: none !important;
        }
      \`}</style>
        </>
    );
}`
        },
        {
            path: "components/FlexAppObserver.tsx",
            code: `"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

interface FlexObserverProps {
    error?: Error & { digest?: string };
    reset?: () => void;
    trackNavigation?: boolean;
    appMeta?: Record<string, unknown>;
}

export default function FlexAppObserver({
    error,
    reset,
    trackNavigation = true,
    appMeta,
}: FlexObserverProps) {
    const previousOverlayContent = useRef("");
    const monitorInterval = useRef<NodeJS.Timeout>(undefined);
    const isInitialNav = useRef(true);

    const pathname = usePathname();
    const searchParams = useSearchParams();

    // Navigation tracking

    if (!trackNavigation) return;
    const isEmbedded = window.parent !== window;
    useEffect(() => {
        console.log(
            { pathname, searchParams, trackNavigation, appMeta, isEmbedded }
        )
        if (!isEmbedded) return;

        const queryObj: Record<string, string> = {};
        searchParams.forEach((val, key) => {
            queryObj[key] = val;
        });

        const href = searchParams.toString()
            ? \`\${pathname}?\${searchParams.toString()}\`
            : pathname;

        window.parent.postMessage(
            {
                type: "FLEXAPP_NAVIGATION",
                route: {
                    path: pathname,
                    query: Object.keys(queryObj).length > 0 ? queryObj : null,
                    href,
                },
                context: {
                    initial: isInitialNav.current,
                    timestamp: Date.now(),
                    ...appMeta,
                },
            },
            "*"
        );

        isInitialNav.current = false;
    }, [pathname, searchParams, trackNavigation, appMeta]);

    // Error monitoring
    useEffect(() => {
        const isEmbedded = window.parent !== window;
        if (!isEmbedded) return;

        const dispatch = (data: unknown) => window.parent.postMessage(data, "*");

        const handleRuntimeError = (evt: ErrorEvent) =>
            dispatch({
                type: "FLEXAPP_EXCEPTION",
                details: {
                    message: evt.message,
                    stack: evt.error?.stack,
                    file: evt.filename,
                    line: evt.lineno,
                    column: evt.colno,
                    origin: "runtime",
                },
                capturedAt: Date.now(),
            });

        const handlePromiseError = (evt: PromiseRejectionEvent) =>
            dispatch({
                type: "FLEXAPP_EXCEPTION",
                details: {
                    message: evt.reason?.message ?? String(evt.reason),
                    stack: evt.reason?.stack,
                    origin: "promise",
                },
                capturedAt: Date.now(),
            });

        const checkDevOverlay = () => {
            const overlayEl = document.querySelector("[data-nextjs-dialog-overlay]");
            const contentEl =
                overlayEl?.querySelector(
                    "h1, h2, .error-message, [data-nextjs-dialog-body]"
                ) ?? null;
            const content = contentEl?.textContent ?? contentEl?.innerHTML ?? "";
            if (content && content !== previousOverlayContent.current) {
                previousOverlayContent.current = content;
                dispatch({
                    type: "FLEXAPP_EXCEPTION",
                    details: { message: content, origin: "dev-overlay" },
                    capturedAt: Date.now(),
                });
            }
        };

        window.addEventListener("error", handleRuntimeError);
        window.addEventListener("unhandledrejection", handlePromiseError);
        monitorInterval.current = setInterval(checkDevOverlay, 1000);

        return () => {
            window.removeEventListener("error", handleRuntimeError);
            window.removeEventListener("unhandledrejection", handlePromiseError);
            monitorInterval.current && clearInterval(monitorInterval.current);
        };
    }, []);

    useEffect(() => {
        if (!error) return;
        window.parent.postMessage(
            {
                type: "flexapp-boundary-error",
                details: {
                    message: error.message,
                    stack: error.stack,
                    digest: error.digest,
                    name: error.name,
                },
                capturedAt: Date.now(),
                client: navigator.userAgent,
            },
            "*"
        );
    }, [error]);

    if (!error) return null;

    const requestAIFix = () => {
        window.parent.postMessage(
            {
                type: "flexapp-fix-with-ai",
                details: {
                    message: error.message,
                    stack: error.stack,
                    digest: error.digest,
                    name: error.name,
                },
                capturedAt: Date.now(),
            },
            "*"
        );
    };

    return (
        <html>
            <body className="min-h-screen bg-background text-foreground flex items-end sm:items-center justify-center p-4 sm:p-8">
                <div className="w-full max-w-lg">
                    {/* Accent bar + Card */}
                    <div className="flex rounded-xl overflow-hidden border border-border shadow-sm">
                        <div className="w-1.5 bg-destructive shrink-0" />
                        <div className="flex-1 p-5 sm:p-6 space-y-5">
                            {/* Header row */}
                            <div className="flex items-start justify-between gap-4">
                                <div className="space-y-1">
                                    <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                        Runtime Error
                                    </p>
                                    <h1 className="text-lg font-medium leading-snug">
                                        {error.name || "Error"}
                                    </h1>
                                </div>
                                {error.digest && (
                                    <code className="text-[10px] px-2 py-1 rounded bg-muted text-muted-foreground font-mono shrink-0">
                                        {error.digest}
                                    </code>
                                )}
                            </div>

                            {/* Error message */}
                            <p className="text-sm text-muted-foreground leading-relaxed">
                                {error.message}
                            </p>

                            {/* Actions row */}
                            <div className="flex items-center gap-3 pt-1">
                                <button
                                    onClick={requestAIFix}
                                    className="inline-flex items-center gap-2 py-2 px-4 bg-primary text-primary-foreground text-sm font-medium rounded-md hover:bg-primary/90 transition-colors"
                                >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                    Fix with AI
                                </button>
                                {reset && (
                                    <button
                                        onClick={reset}
                                        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                                    >
                                        Retry
                                    </button>
                                )}
                            </div>

                            {/* Stack trace - dev only */}
                            {process.env.NODE_ENV === "development" && error.stack && (
                                <div className="pt-3 border-t border-border">
                                    <pre className="text-[11px] font-mono text-muted-foreground leading-relaxed overflow-x-auto whitespace-pre-wrap break-all">
                                        {error.stack}
                                    </pre>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Footer */}
                    <p className="mt-4 text-center text-xs text-muted-foreground/60">
                        FlexApp
                    </p>
                </div>
            </body>
        </html>
    );
}`
        },
        {
            path: "_internals/flex-element-tagger.js",
            code: `"use strict";

/**
 * FlexApp Element Tagger - Turbopack/Webpack Loader
 *
 * Transforms JSX to inject location attributes for visual editing.
 * Injects: data-flex-loc="filepath:line:col" data-flex-name="tagName"
 *
 * SAFE: Never throws errors - returns original source on any failure
 */

// ─────────────────────────────────────────────────────────────────────────────
// Safe imports with fallbacks
// ─────────────────────────────────────────────────────────────────────────────

let parse, MagicString, walk;

try {
  parse = require("@babel/parser").parse;
} catch {
  parse = null;
}

try {
  MagicString = require("magic-string");
} catch {
  MagicString = null;
}

// estree-walker v3 is ESM-only, try multiple import strategies
try {
  walk = require("estree-walker").walk;
} catch {
  try {
    // Try the sync version
    const mod = require("estree-walker/src/sync.js");
    walk = mod.walk || mod.default?.walk;
  } catch {
    walk = null;
  }
}

const path = require("path");
const fs = require("fs");

// ─────────────────────────────────────────────────────────────────────────────
// Element Exclusion Lists
// ─────────────────────────────────────────────────────────────────────────────

const EXCLUDED_ELEMENTS = new Set([
  // React Three Fiber primitives
  "primitive", "mesh", "group", "scene", "object3D",
  "camera", "perspectiveCamera", "orthographicCamera", "cubeCamera", "arrayCamera",
  "instancedMesh", "batchedMesh", "skinnedMesh", "sprite", "lOD",
  "lineSegments", "lineLoop", "points", "skeleton", "bone",
  "bufferGeometry", "instancedBufferGeometry",
  "boxGeometry", "sphereGeometry", "planeGeometry", "cylinderGeometry",
  "coneGeometry", "torusGeometry", "torusKnotGeometry", "ringGeometry",
  "circleGeometry", "tubeGeometry", "extrudeGeometry", "latheGeometry",
  "shapeGeometry", "polyhedronGeometry", "icosahedronGeometry",
  "octahedronGeometry", "tetrahedronGeometry", "dodecahedronGeometry",
  "capsuleGeometry", "edgesGeometry", "wireframeGeometry",
  "material", "meshBasicMaterial", "meshStandardMaterial", "meshPhongMaterial",
  "meshLambertMaterial", "meshToonMaterial", "meshNormalMaterial",
  "meshPhysicalMaterial", "meshDepthMaterial", "meshDistanceMaterial",
  "meshMatcapMaterial", "shaderMaterial", "rawShaderMaterial",
  "pointsMaterial", "lineBasicMaterial", "lineDashedMaterial",
  "spriteMaterial", "shadowMaterial",
  "light", "ambientLight", "directionalLight", "pointLight", "spotLight",
  "hemisphereLight", "rectAreaLight", "lightProbe",
  "texture", "videoTexture", "canvasTexture", "cubeTexture",
  "dataTexture", "compressedTexture", "depthTexture",
  "vector2", "vector3", "vector4", "euler", "quaternion",
  "matrix3", "matrix4", "color", "raycaster", "fog", "fogExp2",
  // Drei components
  "Billboard", "Text", "Text3D", "Html", "Trail", "Decal", "Edges", "Outlines",
  "PerspectiveCamera", "OrthographicCamera", "CubeCamera",
  "OrbitControls", "CameraControls", "TransformControls", "PivotControls",
  "Environment", "Sky", "Stars", "Cloud", "Sparkles", "Float", "Stage",
  "RoundedBox", "Line", "Points", "Instances", "Merged",
  "MeshReflectorMaterial", "MeshTransmissionMaterial", "shaderMaterial",
]);

// ─────────────────────────────────────────────────────────────────────────────
// Simple AST Walker (fallback if estree-walker fails)
// ─────────────────────────────────────────────────────────────────────────────

function simpleWalk(node, callbacks, parent = null) {
  if (!node || typeof node !== "object") return;

  // Add parent reference
  if (parent && !Object.prototype.hasOwnProperty.call(node, "parent")) {
    Object.defineProperty(node, "parent", {
      value: parent,
      enumerable: false,
      writable: true,
    });
  }

  if (callbacks.enter) {
    callbacks.enter(node, parent);
  }

  // Walk children
  for (const key of Object.keys(node)) {
    if (key === "parent") continue;
    const child = node[key];
    if (Array.isArray(child)) {
      for (const item of child) {
        if (item && typeof item === "object" && item.type) {
          simpleWalk(item, callbacks, node);
        }
      }
    } else if (child && typeof child === "object" && child.type) {
      simpleWalk(child, callbacks, node);
    }
  }
}

// Use estree-walker if available, otherwise use simple walker
const walkAst = walk || simpleWalk;

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Quick check if source likely contains JSX
 */
function hasJSX(source) {
  // Look for JSX patterns: <Component, <div, etc.
  return /<[A-Za-z]/.test(source);
}

/**
 * Check if element should receive location attributes
 */
function shouldInjectAttrs(tagName) {
  if (!tagName) return false;
  if (tagName === "Fragment" || tagName === "React.Fragment") return false;
  if (EXCLUDED_ELEMENTS.has(tagName)) return false;
  return true;
}

/**
 * Extract tag name from JSX opening element
 */
function getTagName(node) {
  try {
    const { name } = node;
    if (name.type === "JSXIdentifier") {
      return name.name;
    }
    if (name.type === "JSXMemberExpression") {
      return \`\${name.object.name}.\${name.property.name}\`;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Detect if JSX element is inside a .map() call
 */
function detectMapContext(node) {
  try {
    let current = node;
    let depth = 0;

    while (current && depth < 15) {
      if (
        current.type === "CallExpression" &&
        current.callee?.type === "MemberExpression" &&
        current.callee.property?.name === "map"
      ) {
        const arrayRef = current.callee.object?.name;
        const callback = current.arguments?.[0];

        if (arrayRef && callback?.type === "ArrowFunctionExpression") {
          const indexArg = callback.params?.[1];
          return {
            arrayName: arrayRef,
            indexName: indexArg?.type === "Identifier" ? indexArg.name : null,
          };
        }
      }
      current = current.parent;
      depth++;
    }
  } catch {
    // Ignore errors
  }
  return null;
}

/**
 * Collect Next.js Image import aliases
 */
function collectImageAliases(ast) {
  const aliases = new Set();

  try {
    walkAst(ast, {
      enter(node) {
        if (
          node.type === "ImportDeclaration" &&
          node.source?.value === "next/image"
        ) {
          for (const spec of node.specifiers || []) {
            if (spec.local?.name) {
              aliases.add(spec.local.name);
            }
          }
        }
      },
    });
  } catch {
    // Ignore errors
  }

  return aliases;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Loader
// ─────────────────────────────────────────────────────────────────────────────

/**
 * FlexApp Element Tagger Loader
 * SAFE: Returns original source on any error
 */
function flexElementTagger(source, sourceMap) {
  const callback = this.async();
  // return callback(null, source, sourceMap);
  // Early exit: missing dependencies
  if (!parse || !MagicString) {
    return callback(null, source, sourceMap);
  }

  // Early exit: no resource path or it's a directory
  if (!this.resourcePath) {
    return callback(null, source, sourceMap);
  }

  // Early exit: path doesn't look like a file (no extension)
  const ext = path.extname(this.resourcePath);
  if (!ext || !['.tsx', '.jsx', '.ts', '.js'].includes(ext)) {
    return callback(null, source, sourceMap);
  }

  // Early exit: check if it's actually a file (not a directory)
  try {
    const stat = fs.statSync(this.resourcePath);
    if (!stat.isFile()) {
      return callback(null, source, sourceMap);
    }
  } catch {
    // If stat fails, still try to process (might be virtual file)
  }

  // Early exit: node_modules
  if (/node_modules/.test(this.resourcePath)) {
    return callback(null, source, sourceMap);
  }

  // Early exit: no JSX detected
  if (!hasJSX(source)) {
    return callback(null, source, sourceMap);
  }

  try {
    // Parse source
    const ast = parse(source, {
      sourceType: "module",
      plugins: ["jsx", "typescript"],
      errorRecovery: true, // Don't fail on syntax errors
    });

    if (!ast || !ast.program) {
      return callback(null, source, sourceMap);
    }

    const magicStr = new MagicString(source);
    const relativePath = path.relative(process.cwd(), this.resourcePath);
    const imageAliases = collectImageAliases(ast);
    let hasChanges = false;

    // Add parent references
    walkAst(ast.program, {
      enter() { }, // Just to trigger parent ref addition
    });

    // Process JSX elements
    walkAst(ast.program, {
      enter(node) {
        try {
          if (node.type !== "JSXOpeningElement") return;

          let tagName = getTagName(node);
          if (!tagName) return;

          // Check if already has data-flex-loc
          const hasAttr = node.attributes?.some(
            (attr) =>
              attr.type === "JSXAttribute" &&
              attr.name?.name === "data-flex-loc"
          );
          if (hasAttr) return;

          // Normalize Next.js Image to img
          const isNextImage = imageAliases.has(tagName.split(".")[0]);
          const displayName = isNextImage ? "img" : tagName;

          // Check if we should tag this element
          if (!shouldInjectAttrs(tagName) && !isNextImage) return;

          // Ensure we have location info
          if (!node.loc?.start || !node.name?.end) return;

          // Build location identifier
          const { line, column } = node.loc.start;
          let locId = \`\${relativePath}:\${line}:\${column}\`;

          // Add iteration context if inside .map()
          const mapCtx = detectMapContext(node);
          if (mapCtx?.arrayName) {
            locId += \`#\${mapCtx.arrayName}\`;
          }

          // Inject data-flex-iter for map index if available
          if (mapCtx?.indexName) {
            magicStr.appendLeft(
              node.name.end,
              \` data-flex-iter=\${mapCtx.indexName}\`
            );
          }

          // Inject location and name attributes
          magicStr.appendLeft(
            node.name.end,
            \` data-flex-loc="\${locId}" data-flex-name="\${displayName}"\`
          );

          hasChanges = true;
        } catch {
          // Ignore errors for individual nodes
        }
      },
    });

    // Return original if no changes
    if (!hasChanges) {
      return callback(null, source, sourceMap);
    }

    // Generate output
    const output = magicStr.toString();
    const outputMap = magicStr.generateMap({ hires: true });

    // Turbopack expects sourcemap as JSON string
    callback(null, output, JSON.stringify(outputMap));

  } catch (error) {
    // On ANY error, return original source unchanged
    console.warn("[flex-element-tagger] Skipping file due to error:", this.resourcePath);
    callback(null, source, sourceMap);
  }
}

module.exports = flexElementTagger;
module.exports.default = flexElementTagger;
`
        },
        {
            path: "next.config.ts",
            code: `import type { NextConfig } from "next";

const loaderPath = require.resolve('./_internals/flex-element-tagger.js');

const nextConfig: NextConfig = {
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: '**',
            },
            {
                protocol: 'http',
                hostname: '**',
            },
        ],
    },
    typescript: {
        ignoreBuildErrors: true,
    },
    eslint: {
        ignoreDuringBuilds: true,
    },
    turbopack: {
        rules: {
            "*.{jsx,tsx}": {
                loaders: [loaderPath]
            }
        }
    },
} as NextConfig;

export default nextConfig;
`
        }
    ],
    "mobile": [
        {
            path: "components/VisualInspector.tsx",
            code: `/**
 * FlexVisualInspector - Visual element inspector for Expo Web
 * Enables element selection and inspection when running in an iframe
 * Communicates with parent frame for element editing capabilities
 */

import React, { useEffect, useReducer, useRef, useCallback } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────
const CHANNEL = "FLEXAPP_INSPECTOR" as const;
const STORAGE_KEY = "flex_inspector_active" as const;
const SELECTED_KEY = "flex_selected_element" as const;
const DATA_ATTR = "data-flex-loc" as const;
const OVERLAY_PADDING = 4;
const MAX_SELECTIONS = 5;

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
interface Rect {
    top: number;
    left: number;
    width: number;
    height: number;
}

interface ElementInfo {
    id: string;
    tag: string;
    rect: Rect;
    editable: boolean;
    styles: ComputedStyles;
    className: string;
    src?: string;
}

interface ComputedStyles {
    fontSize: string;
    color: string;
    fontWeight: string;
    fontFamily: string;
    fontStyle: string;
    textAlign: string;
    textDecoration: string;
    lineHeight: string;
    letterSpacing: string;
    backgroundColor: string;
    backgroundImage: string;
    borderRadius: string;
    opacity: string;
    padding: string;
    margin: string;
    display: string;
    flexDirection: string;
    alignItems: string;
    justifyContent: string;
    gap: string;
    width: string;
    height: string;
}

interface SourceLocation {
    file: string;
    line: number;
    col: number;
}

// Inbound messages (from parent)
type InboundMessage =
    | { channel: typeof CHANNEL; action: "ACTIVATE"; value: boolean }
    | { channel: typeof CHANNEL; action: "HOVER_ELEMENT"; elementId: string | null }
    | { channel: typeof CHANNEL; action: "SCROLL_BY"; dx: number; dy: number }
    | { channel: typeof CHANNEL; action: "APPLY_STYLES"; elementId: string; styles: Record<string, string> }
    | { channel: typeof CHANNEL; action: "APPLY_IMAGE"; elementId: string; src: string }
    | { channel: typeof CHANNEL; action: "PREVIEW_FONT"; elementId: string; font: string }
    | { channel: typeof CHANNEL; action: "CLEAR_STYLES"; elementId: string }
    | { channel: typeof CHANNEL; action: "RESIZE"; elementId: string; width: number; height: number };

// Outbound messages (to parent)
type OutboundMessage =
    | { channel: typeof CHANNEL; event: "READY" }
    | { channel: typeof CHANNEL; event: "MODE_CHANGED"; active: boolean }
    | { channel: typeof CHANNEL; event: "HOVER"; element: ElementInfo | null }
    | { channel: typeof CHANNEL; event: "SELECT"; elements: ElementInfo[]; position: { x: number; y: number } }
    | { channel: typeof CHANNEL; event: "DESELECT" }
    | { channel: typeof CHANNEL; event: "TEXT_EDIT"; elementId: string; before: string; after: string; source: SourceLocation }
    | { channel: typeof CHANNEL; event: "STYLE_COMMIT"; elementId: string; styles: Record<string, string>; source: SourceLocation; className: string }
    | { channel: typeof CHANNEL; event: "IMAGE_COMMIT"; elementId: string; before: string; after: string; source: SourceLocation }
    | { channel: typeof CHANNEL; event: "RESIZE_COMMIT"; elementId: string; width: string; height: string; source: SourceLocation }
    | { channel: typeof CHANNEL; event: "POSITION_UPDATE"; elementId: string; rect: Rect }
    | { channel: typeof CHANNEL; event: "SCROLL_START" }
    | { channel: typeof CHANNEL; event: "SCROLL_END" };

// State
interface SelectedElement {
    id: string;
    rect: Rect;
    tag: string;
    element: HTMLElement;
}

interface InspectorState {
    active: boolean;
    hoveredId: string | null;
    hoveredRect: Rect | null;
    hoveredTag: string | null;
    selectedElements: SelectedElement[];
    isScrolling: boolean;
    isResizing: boolean;
    resizeHandle: string | null;
}

type Action =
    | { type: "SET_ACTIVE"; value: boolean }
    | { type: "SET_HOVER"; id: string | null; rect: Rect | null; tag: string | null }
    | { type: "ADD_SELECTED"; selected: SelectedElement }
    | { type: "CLEAR_SELECTIONS" }
    | { type: "UPDATE_SELECTED_RECTS" }
    | { type: "SET_SCROLLING"; value: boolean }
    | { type: "SET_RESIZING"; value: boolean; handle: string | null }
    | { type: "CLEAR_HOVER" };

// ─────────────────────────────────────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────────────────────────────────────
const isEmbedded = (): boolean => {
    if (Platform.OS !== "web" || typeof window === "undefined") return false;
    try {
        return window.self !== window.top;
    } catch {
        return true;
    }
};

const emit = (() => {
    let lastPayload = "";
    return (msg: OutboundMessage) => {
        if (Platform.OS !== "web" || typeof window === "undefined") return;
        const json = JSON.stringify(msg);
        if (json === lastPayload) return;
        lastPayload = json;
        window.parent.postMessage(msg, "*");
    };
})();

const padRect = (r: DOMRect): Rect => ({
    top: r.top - OVERLAY_PADDING,
    left: r.left - OVERLAY_PADDING,
    width: r.width + OVERLAY_PADDING * 2,
    height: r.height + OVERLAY_PADDING * 2,
});

const parseLocation = (id: string): SourceLocation | null => {
    const parts = id.split(":");
    if (parts.length < 3) return null;
    const col = parseInt(parts.pop()!, 10);
    const line = parseInt(parts.pop()!, 10);
    const file = parts.join(":");
    if (isNaN(line) || isNaN(col)) return null;
    return { file, line, col };
};

const normalizeStyleValue = (prop: string, val: string): string => {
    if (prop === "backgroundColor" && (val === "rgba(0, 0, 0, 0)" || val === "transparent")) return "transparent";
    if (prop === "backgroundImage" && val === "none") return "none";
    if (prop === "textDecoration" && val.includes("none")) return "none";
    if (prop === "fontStyle" && val === "normal") return "normal";
    if (prop === "opacity" && val === "1") return "1";
    if ((prop.includes("padding") || prop.includes("margin")) && (val === "0px" || val === "0")) return "0";
    if (prop === "borderRadius" && val === "0px") return "0";
    if (prop === "letterSpacing" && (val === "normal" || val === "0px")) return "normal";
    if (prop === "gap" && (val === "normal" || val === "0px")) return "0";
    return val;
};

const getComputedStyles = (el: HTMLElement): ComputedStyles => {
    const cs = window.getComputedStyle(el);
    const get = (p: string) => normalizeStyleValue(p, cs.getPropertyValue(p.replace(/([A-Z])/g, "-$1").toLowerCase()));
    return {
        fontSize: get("fontSize"),
        color: get("color"),
        fontWeight: get("fontWeight"),
        fontFamily: get("fontFamily"),
        fontStyle: get("fontStyle"),
        textAlign: get("textAlign"),
        textDecoration: get("textDecoration"),
        lineHeight: get("lineHeight"),
        letterSpacing: get("letterSpacing"),
        backgroundColor: get("backgroundColor"),
        backgroundImage: get("backgroundImage"),
        borderRadius: get("borderRadius"),
        opacity: get("opacity"),
        padding: \`\${get("paddingTop")} \${get("paddingRight")} \${get("paddingBottom")} \${get("paddingLeft")}\`,
        margin: \`\${get("marginTop")} \${get("marginRight")} \${get("marginBottom")} \${get("marginLeft")}\`,
        display: get("display"),
        flexDirection: get("flexDirection"),
        alignItems: get("alignItems"),
        justifyContent: get("justifyContent"),
        gap: get("gap"),
        width: get("width"),
        height: get("height"),
    };
};

const canEditText = (el: HTMLElement): boolean => {
    const tag = el.tagName.toLowerCase();
    // React Native Web typically uses div for Text components
    const editableTags = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "span", "div", "li", "a", "button", "label", "td", "th"];
    if (el.contentEditable === "true" || tag === "input" || tag === "textarea") return true;
    if (!editableTags.includes(tag) || !el.textContent?.trim()) return false;
    const hasDirectText = Array.from(el.childNodes).some(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    return el.childElementCount === 0 || (el.childElementCount <= 1 && hasDirectText);
};

const getDirectText = (el: HTMLElement): string => {
    let txt = "";
    for (const n of el.childNodes) {
        if (n.nodeType === Node.TEXT_NODE) txt += n.textContent || "";
    }
    return txt;
};

const normalizeImgSrc = (src: string): string => {
    if (!src) return "";
    try {
        const url = new URL(src, location.origin);
        return url.href;
    } catch {
        return src;
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// Reducer
// ─────────────────────────────────────────────────────────────────────────────
const initialState: InspectorState = {
    active: false,
    hoveredId: null,
    hoveredRect: null,
    hoveredTag: null,
    selectedElements: [],
    isScrolling: false,
    isResizing: false,
    resizeHandle: null,
};

function reducer(state: InspectorState, action: Action): InspectorState {
    switch (action.type) {
        case "SET_ACTIVE":
            return { ...state, active: action.value };
        case "SET_HOVER":
            return { ...state, hoveredId: action.id, hoveredRect: action.rect, hoveredTag: action.tag };
        case "ADD_SELECTED":
            return { ...state, selectedElements: [...state.selectedElements, action.selected] };
        case "CLEAR_SELECTIONS":
            return { ...state, selectedElements: [] };
        case "UPDATE_SELECTED_RECTS":
            return {
                ...state,
                selectedElements: state.selectedElements.map((sel) => ({
                    ...sel,
                    rect: padRect(sel.element.getBoundingClientRect()),
                })),
            };
        case "SET_SCROLLING":
            return { ...state, isScrolling: action.value };
        case "SET_RESIZING":
            return { ...state, isResizing: action.value, resizeHandle: action.handle };
        case "CLEAR_HOVER":
            return { ...state, hoveredId: null, hoveredRect: null, hoveredTag: null };
        default:
            return state;
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────
export default function FlexVisualInspector() {
    const [state, dispatch] = useReducer(reducer, initialState, (init) => {
        if (Platform.OS === "web" && typeof window !== "undefined") {
            try {
                const stored = localStorage.getItem(STORAGE_KEY);
                return { ...init, active: stored === "true" };
            } catch {
                return init;
            }
        }
        return init;
    });

    const activeRef = useRef(state.active);
    const selectedElRef = useRef<HTMLElement | null>(null);
    const editingElRef = useRef<HTMLElement | null>(null);
    const originalTextRef = useRef("");
    const originalSrcRef = useRef("");
    const appliedStylesRef = useRef<Map<string, Record<string, string>>>(new Map());
    const scrollTimeoutRef = useRef<number | null>(null);
    const resizeStartRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);

    // Sync active state
    useEffect(() => {
        activeRef.current = state.active;
        if (Platform.OS === "web" && typeof window !== "undefined") {
            try {
                localStorage.setItem(STORAGE_KEY, String(state.active));
            } catch {}
        }
        emit({ channel: CHANNEL, event: "MODE_CHANGED", active: state.active });
    }, [state.active]);

    // Notify parent on mount if restored
    useEffect(() => {
        if (!isEmbedded()) return;
        emit({ channel: CHANNEL, event: "READY" });
        if (state.active) {
            emit({ channel: CHANNEL, event: "MODE_CHANGED", active: true });
        }
    }, []);

    // Build element info
    const buildElementInfo = useCallback((el: HTMLElement): ElementInfo => {
        const id = el.getAttribute(DATA_ATTR) || "";
        const tag = el.getAttribute("data-flex-name") || el.tagName.toLowerCase();
        const rect = padRect(el.getBoundingClientRect());
        const editable = canEditText(el);
        const styles = getComputedStyles(el);
        const className = el.className || "";
        const src = el.tagName.toLowerCase() === "img" ? (el as HTMLImageElement).src : undefined;
        return { id, tag, rect, editable, styles, className, src };
    }, []);

    // Handle element click
    const handleSelect = useCallback((el: HTMLElement, clickPos: { x: number; y: number }, currentSelections: SelectedElement[]) => {
        const info = buildElementInfo(el);

        // Check if already selected
        if (currentSelections.some(s => s.id === info.id)) {
            return;
        }

        // Check selection limit
        if (currentSelections.length >= MAX_SELECTIONS) {
            return;
        }

        selectedElRef.current = el;

        const selected: SelectedElement = {
            id: info.id,
            rect: info.rect,
            tag: info.tag,
            element: el,
        };

        dispatch({ type: "ADD_SELECTED", selected });
        dispatch({ type: "CLEAR_HOVER" });

        // Get all selected elements including the new one
        const allSelected = [...currentSelections, selected];
        const allInfos = allSelected.map(s => buildElementInfo(s.element));

        // Persist selection
        if (Platform.OS === "web" && typeof window !== "undefined") {
            try {
                localStorage.setItem(SELECTED_KEY, JSON.stringify({ ids: allSelected.map(s => s.id) }));
            } catch {}
        }

        emit({ channel: CHANNEL, event: "SELECT", elements: allInfos, position: clickPos });

        // Setup editing if text editable (only for last selected)
        if (info.editable && el.contentEditable !== "true") {
            originalTextRef.current = el.childElementCount > 0 ? getDirectText(el) : el.innerText;
            el.contentEditable = "true";
            editingElRef.current = el;

            // Protect child elements
            el.querySelectorAll("*").forEach((child) => {
                (child as HTMLElement).contentEditable = "false";
            });
        }

        // Track image src
        if (el.tagName.toLowerCase() === "img") {
            originalSrcRef.current = normalizeImgSrc((el as HTMLImageElement).src);
        }
    }, [buildElementInfo]);

    // Cleanup editing
    const cleanupEditing = useCallback(() => {
        const el = editingElRef.current;
        if (!el) return;

        const id = el.getAttribute(DATA_ATTR);
        if (!id) return;

        // Commit text changes
        const newText = el.childElementCount > 0 ? getDirectText(el) : el.innerText;
        if (newText !== originalTextRef.current) {
            const loc = parseLocation(id);
            if (loc) {
                emit({
                    channel: CHANNEL,
                    event: "TEXT_EDIT",
                    elementId: id,
                    before: originalTextRef.current,
                    after: newText,
                    source: loc,
                });
            }
        }

        // Commit styles
        const styles = appliedStylesRef.current.get(id);
        if (styles && Object.keys(styles).length > 0) {
            const loc = parseLocation(id);
            if (loc) {
                emit({
                    channel: CHANNEL,
                    event: "STYLE_COMMIT",
                    elementId: id,
                    styles,
                    source: loc,
                    className: el.className || "",
                });
            }
            appliedStylesRef.current.delete(id);
        }

        // Commit image changes
        if (el.tagName.toLowerCase() === "img") {
            const newSrc = normalizeImgSrc((el as HTMLImageElement).src);
            if (newSrc !== originalSrcRef.current && originalSrcRef.current) {
                const loc = parseLocation(id);
                if (loc) {
                    emit({
                        channel: CHANNEL,
                        event: "IMAGE_COMMIT",
                        elementId: id,
                        before: originalSrcRef.current,
                        after: newSrc,
                        source: loc,
                    });
                }
            }
        }

        // Restore element
        el.contentEditable = "false";
        el.querySelectorAll('[contenteditable="false"]').forEach((child) => {
            (child as HTMLElement).removeAttribute("contenteditable");
        });

        editingElRef.current = null;
        originalTextRef.current = "";
        originalSrcRef.current = "";
    }, []);

    // Deselect
    const handleDeselect = useCallback(() => {
        cleanupEditing();
        selectedElRef.current = null;
        dispatch({ type: "CLEAR_SELECTIONS" });
        if (Platform.OS === "web" && typeof window !== "undefined") {
            try {
                localStorage.removeItem(SELECTED_KEY);
            } catch {}
        }
        emit({ channel: CHANNEL, event: "DESELECT" });
    }, [cleanupEditing]);

    // Pointer move handler
    useEffect(() => {
        if (!isEmbedded()) return;

        const onPointerMove = (e: PointerEvent) => {
            if (!activeRef.current || state.isResizing || state.isScrolling) return;

            const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>(\`[\${DATA_ATTR}]\`) ?? null;

            if (!hit) {
                if (state.hoveredId) {
                    dispatch({ type: "SET_HOVER", id: null, rect: null, tag: null });
                    emit({ channel: CHANNEL, event: "HOVER", element: null });
                }
                return;
            }

            const id = hit.getAttribute(DATA_ATTR);
            const isSelected = state.selectedElements.some(s => s.id === id);
            if (id === state.hoveredId || isSelected) return;

            const info = buildElementInfo(hit);
            dispatch({ type: "SET_HOVER", id: info.id, rect: info.rect, tag: info.tag });
            emit({ channel: CHANNEL, event: "HOVER", element: info });
        };

        const onPointerLeave = () => {
            if (!activeRef.current) return;
            dispatch({ type: "CLEAR_HOVER" });
            emit({ channel: CHANNEL, event: "HOVER", element: null });
        };

        document.addEventListener("pointermove", onPointerMove);
        document.addEventListener("pointerleave", onPointerLeave);
        return () => {
            document.removeEventListener("pointermove", onPointerMove);
            document.removeEventListener("pointerleave", onPointerLeave);
        };
    }, [state.hoveredId, state.selectedElements, state.isResizing, state.isScrolling, buildElementInfo]);

    // Click handler
    useEffect(() => {
        if (!isEmbedded()) return;

        const onClick = (e: MouseEvent) => {
            if (!activeRef.current) return;

            const target = e.target as HTMLElement;

            // Prevent link navigation
            const link = target.closest("a");
            if (link && !link.isContentEditable) {
                e.preventDefault();
                e.stopPropagation();
            }

            const hit = target.closest<HTMLElement>(\`[\${DATA_ATTR}]\`);
            if (!hit) {
                handleDeselect();
                return;
            }

            const id = hit.getAttribute(DATA_ATTR);
            const isAlreadySelected = state.selectedElements.some(s => s.id === id);
            if (isAlreadySelected) return; // Already selected

            // Cleanup previous editing
            cleanupEditing();

            handleSelect(hit, { x: e.clientX, y: e.clientY }, state.selectedElements);
        };

        document.addEventListener("click", onClick, true);
        return () => document.removeEventListener("click", onClick, true);
    }, [state.selectedElements, handleSelect, handleDeselect, cleanupEditing]);

    // Scroll tracking
    useEffect(() => {
        if (!isEmbedded()) return;

        const onScroll = () => {
            if (!activeRef.current) return;

            if (!state.isScrolling) {
                dispatch({ type: "SET_SCROLLING", value: true });
                emit({ channel: CHANNEL, event: "SCROLL_START" });
            }

            if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);

            scrollTimeoutRef.current = window.setTimeout(() => {
                dispatch({ type: "SET_SCROLLING", value: false });
                emit({ channel: CHANNEL, event: "SCROLL_END" });

                // Update selected rects
                dispatch({ type: "UPDATE_SELECTED_RECTS" });
            }, 150);
        };

        window.addEventListener("scroll", onScroll, true);
        return () => window.removeEventListener("scroll", onScroll, true);
    }, [state.isScrolling]);

    // Handle inbound messages
    useEffect(() => {
        if (!isEmbedded()) return;

        const onMessage = (e: MessageEvent<InboundMessage>) => {
            const msg = e.data;
            if (msg?.channel !== CHANNEL) return;

            switch (msg.action) {
                case "ACTIVATE":
                    dispatch({ type: "SET_ACTIVE", value: msg.value });
                    if (!msg.value) handleDeselect();
                    break;

                case "SCROLL_BY":
                    window.scrollBy({ left: msg.dx, top: msg.dy, behavior: "auto" });
                    break;

                case "APPLY_STYLES": {
                    const elements = document.querySelectorAll<HTMLElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    elements.forEach((el) => {
                        Object.entries(msg.styles).forEach(([prop, val]) => {
                            const cssProp = prop.replace(/([A-Z])/g, "-$1").toLowerCase();
                            el.style.setProperty(cssProp, val, "important");
                        });
                    });
                    // Track applied styles
                    const existing = appliedStylesRef.current.get(msg.elementId) || {};
                    appliedStylesRef.current.set(msg.elementId, { ...existing, ...msg.styles });

                    // Update rects
                    requestAnimationFrame(() => {
                        dispatch({ type: "UPDATE_SELECTED_RECTS" });
                    });
                    break;
                }

                case "APPLY_IMAGE": {
                    const img = document.querySelector<HTMLImageElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    if (img?.tagName.toLowerCase() === "img") {
                        img.removeAttribute("srcset");
                        img.src = msg.src;
                    }
                    break;
                }

                case "PREVIEW_FONT": {
                    const el = document.querySelector<HTMLElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    if (el) {
                        // Load font
                        const fontKey = msg.font.replace(/[\s']+/g, "+");
                        const link = document.createElement("link");
                        link.rel = "stylesheet";
                        link.href = \`https://fonts.googleapis.com/css2?family=\${fontKey}:wght@400;500;600;700&display=swap\`;
                        document.head.appendChild(link);

                        el.style.setProperty("font-family", msg.font, "important");
                    }
                    break;
                }

                case "CLEAR_STYLES": {
                    const el = document.querySelector<HTMLElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    if (el) {
                        el.removeAttribute("style");
                        appliedStylesRef.current.delete(msg.elementId);
                    }
                    break;
                }

                case "RESIZE": {
                    const el = document.querySelector<HTMLElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    if (el) {
                        el.style.setProperty("width", \`\${msg.width}px\`, "important");
                        el.style.setProperty("height", \`\${msg.height}px\`, "important");

                        // Track
                        const existing = appliedStylesRef.current.get(msg.elementId) || {};
                        appliedStylesRef.current.set(msg.elementId, {
                            ...existing,
                            width: \`\${msg.width}px\`,
                            height: \`\${msg.height}px\`,
                        });

                        // Update rects
                        requestAnimationFrame(() => {
                            dispatch({ type: "UPDATE_SELECTED_RECTS" });
                        });
                    }
                    break;
                }

                case "HOVER_ELEMENT": {
                    if (!msg.elementId) {
                        dispatch({ type: "CLEAR_HOVER" });
                        return;
                    }
                    const el = document.querySelector<HTMLElement>(\`[\${DATA_ATTR}="\${msg.elementId}"]\`);
                    if (el) {
                        const info = buildElementInfo(el);
                        dispatch({ type: "SET_HOVER", id: info.id, rect: info.rect, tag: info.tag });
                    }
                    break;
                }
            }
        };

        window.addEventListener("message", onMessage);
        return () => window.removeEventListener("message", onMessage);
    }, [handleDeselect, buildElementInfo]);

    // Keyboard handler
    useEffect(() => {
        if (!isEmbedded()) return;

        const onKeyDown = (e: KeyboardEvent) => {
            if (!activeRef.current) return;

            if (e.key === "Escape") {
                if (editingElRef.current) {
                    editingElRef.current.blur();
                    cleanupEditing();
                } else if (state.selectedElements.length > 0) {
                    handleDeselect();
                }
            }
        };

        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [state.selectedElements, cleanupEditing, handleDeselect]);

    // Resize handlers
    const onResizeStart = useCallback((handle: string, e: React.GestureResponderEvent) => {
        if (!selectedElRef.current || Platform.OS !== "web") return;

        const nativeEvent = e.nativeEvent as unknown as { pageX: number; pageY: number };
        const rect = selectedElRef.current.getBoundingClientRect();
        resizeStartRef.current = { x: nativeEvent.pageX, y: nativeEvent.pageY, w: rect.width, h: rect.height };
        dispatch({ type: "SET_RESIZING", value: true, handle });
        dispatch({ type: "CLEAR_HOVER" });
    }, []);

    useEffect(() => {
        if (!state.isResizing || !resizeStartRef.current || !state.resizeHandle || Platform.OS !== "web") return;

        const onMouseMove = (e: MouseEvent) => {
            if (!selectedElRef.current || !resizeStartRef.current) return;

            const dx = e.clientX - resizeStartRef.current.x;
            const dy = e.clientY - resizeStartRef.current.y;
            const handle = state.resizeHandle!;

            let w = resizeStartRef.current.w;
            let h = resizeStartRef.current.h;

            if (handle.includes("e")) w += dx;
            if (handle.includes("w")) w -= dx;
            if (handle.includes("s")) h += dy;
            if (handle.includes("n")) h -= dy;

            w = Math.max(20, w);
            h = Math.max(20, h);

            selectedElRef.current.style.setProperty("width", \`\${w}px\`, "important");
            selectedElRef.current.style.setProperty("height", \`\${h}px\`, "important");

            dispatch({ type: "UPDATE_SELECTED_RECTS" });
        };

        const onMouseUp = () => {
            if (selectedElRef.current) {
                const id = selectedElRef.current.getAttribute(DATA_ATTR);
                if (id) {
                    const cs = window.getComputedStyle(selectedElRef.current);
                    const loc = parseLocation(id);
                    if (loc) {
                        emit({
                            channel: CHANNEL,
                            event: "RESIZE_COMMIT",
                            elementId: id,
                            width: cs.width,
                            height: cs.height,
                            source: loc,
                        });
                    }
                }
            }
            dispatch({ type: "SET_RESIZING", value: false, handle: null });
            resizeStartRef.current = null;
        };

        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", onMouseUp);
        return () => {
            document.removeEventListener("mousemove", onMouseMove);
            document.removeEventListener("mouseup", onMouseUp);
        };
    }, [state.isResizing, state.resizeHandle]);

    // Prevent navigation in edit mode
    useEffect(() => {
        if (!state.active || Platform.OS !== "web") return;

        const preventSubmit = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
        };

        document.addEventListener("submit", preventSubmit, true);
        return () => document.removeEventListener("submit", preventSubmit, true);
    }, [state.active]);

    // Don't render if not web, not embedded, or not active
    if (Platform.OS !== "web" || !state.active) return null;

    const resizeHandles = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];

    const getHandleStyle = (handle: string): Record<string, number | string> => {
        const base: Record<string, number | string> = {
            position: "absolute",
            width: 8,
            height: 8,
            backgroundColor: "#3b82f6",
            borderWidth: 1,
            borderColor: "white",
            borderRadius: 2,
            zIndex: 10002,
        };

        const posMap: Record<string, Record<string, number | string>> = {
            n: { top: -4, left: "50%", transform: "translateX(-50%)", cursor: "ns-resize" },
            ne: { top: -4, right: -4, cursor: "nesw-resize" },
            e: { top: "50%", right: -4, transform: "translateY(-50%)", cursor: "ew-resize" },
            se: { bottom: -4, right: -4, cursor: "nwse-resize" },
            s: { bottom: -4, left: "50%", transform: "translateX(-50%)", cursor: "ns-resize" },
            sw: { bottom: -4, left: -4, cursor: "nesw-resize" },
            w: { top: "50%", left: -4, transform: "translateY(-50%)", cursor: "ew-resize" },
            nw: { top: -4, left: -4, cursor: "nwse-resize" },
        };

        return { ...base, ...posMap[handle] };
    };

    return (
        <View style={styles.container} pointerEvents="box-none">
            {/* Hover overlay */}
            {state.hoveredRect && !state.selectedElements.some(s => s.id === state.hoveredId) && !state.isScrolling && (
                <View
                    style={[
                        styles.hoverOverlay,
                        {
                            top: state.hoveredRect.top,
                            left: state.hoveredRect.left,
                            width: state.hoveredRect.width,
                            height: state.hoveredRect.height,
                        },
                    ]}
                    pointerEvents="none"
                >
                    {state.hoveredTag && (
                        <View style={styles.hoverTag}>
                            <Text style={styles.hoverTagText}>{state.hoveredTag}</Text>
                        </View>
                    )}
                </View>
            )}

            {/* Selected overlays */}
            {!state.isScrolling && state.selectedElements.map((selected, index) => (
                <View
                    key={selected.id}
                    style={[
                        styles.selectedOverlay,
                        {
                            top: selected.rect.top,
                            left: selected.rect.left,
                            width: selected.rect.width,
                            height: selected.rect.height,
                            zIndex: 10001 + index,
                        },
                    ]}
                    pointerEvents="box-none"
                >
                    {selected.tag && (
                        <View style={styles.selectedTag}>
                            <Text style={styles.selectedTagText}>
                                {selected.tag} ({index + 1}/{state.selectedElements.length})
                            </Text>
                        </View>
                    )}

                    {/* Resize handles - only show for last selected element */}
                    {index === state.selectedElements.length - 1 && resizeHandles.map((handle) => (
                        <View
                            key={handle}
                            style={getHandleStyle(handle) as any}
                            onStartShouldSetResponder={() => true}
                            onResponderGrant={(e) => onResizeStart(handle, e)}
                        />
                    ))}
                </View>
            ))}
        </View>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    container: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 99999,
    },
    hoverOverlay: {
        position: "absolute",
        borderWidth: 2,
        borderStyle: "dashed",
        borderColor: "#3b82f6",
        backgroundColor: "rgba(59, 130, 246, 0.08)",
        borderRadius: 4,
        zIndex: 10000,
    },
    hoverTag: {
        position: "absolute",
        top: -22,
        left: 0,
        backgroundColor: "#3b82f6",
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 3,
    },
    hoverTagText: {
        color: "white",
        fontSize: 11,
        fontFamily: "system-ui, sans-serif",
    },
    selectedOverlay: {
        position: "absolute",
        borderWidth: 2,
        borderColor: "#3b82f6",
        backgroundColor: "rgba(59, 130, 246, 0.04)",
        borderRadius: 4,
    },
    selectedTag: {
        position: "absolute",
        top: -22,
        left: 0,
        backgroundColor: "#3b82f6",
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 3,
    },
    selectedTagText: {
        color: "white",
        fontSize: 11,
        fontWeight: "500",
        fontFamily: "system-ui, sans-serif",
    },
});

export { FlexVisualInspector };
`
        },
        {
            path: "components/ErrorBoundary.tsx",
            code: `/**
 * FlexErrorBoundary - React Error Boundary with integrated error reporting
 * Catches runtime errors and sends them to the parent iframe for AI debugging
 * Uses same event names as FlexAppObserver for Next.js compatibility
 */

import React, { Component, ReactNode, ErrorInfo } from "react";
import { Platform, StyleSheet, Text, View, TouchableOpacity } from "react-native";

// ============================================================================
// Configuration
// ============================================================================

const ERROR_DEDUPE_WINDOW_MS = 5000;

// ============================================================================
// Types
// ============================================================================

interface ErrorBoundaryProps {
    children: ReactNode;
    onError?: (error: Error, errorInfo: ErrorInfo) => void;
    fallback?: ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
    errorInfo: ErrorInfo | null;
}

// ============================================================================
// Error Reporting Utilities
// ============================================================================

const reportedErrors = new Set<string>();

function generateFingerprint(message: string, stack?: string): string {
    const stackLine = stack?.split("\\n")[1] || "";
    return \`\${message}: \${stackLine}\`.slice(0, 200);
}

function shouldReport(fingerprint: string): boolean {
    if (reportedErrors.has(fingerprint)) {
        return false;
    }
    reportedErrors.add(fingerprint);
    setTimeout(() => reportedErrors.delete(fingerprint), ERROR_DEDUPE_WINDOW_MS);
    return true;
}

function dispatch(data: unknown): void {
    if (Platform.OS === "web" && typeof window !== "undefined" && window.parent !== window) {
        try {
            window.parent.postMessage(data, "*");
        } catch {
            // Parent blocked communication
        }
    } else if (Platform.OS !== "web") {
        try {
            const { requireOptionalNativeModule } = require("expo-modules-core");
            const Bridge = requireOptionalNativeModule("FlexBridge");
            Bridge?.sendMessage?.({ type: "runtime-error", payload: JSON.stringify(data) });
        } catch {
            // Bridge unavailable
        }
    }
}

function reportException(
    message: string,
    origin: "runtime" | "promise" | "console" | "boundary",
    details?: {
        stack?: string;
        file?: string;
        line?: number;
        column?: number;
        componentStack?: string;
        name?: string;
    }
): void {
    const fingerprint = generateFingerprint(message, details?.stack);
    if (!shouldReport(fingerprint)) return;

    dispatch({
        type: "FLEXAPP_EXCEPTION",
        details: {
            message,
            stack: details?.stack,
            file: details?.file,
            line: details?.line,
            column: details?.column,
            componentStack: details?.componentStack,
            name: details?.name,
            origin,
        },
        capturedAt: Date.now(),
    });
}

function reportBoundaryError(error: Error, componentStack?: string): void {
    dispatch({
        type: "flexapp-boundary-error",
        details: {
            message: error.message,
            stack: error.stack,
            name: error.name,
            componentStack,
        },
        capturedAt: Date.now(),
        client: Platform.OS === "web" && typeof navigator !== "undefined"
            ? navigator.userAgent
            : \`react-native-\${Platform.OS}\`,
    });
}

function requestAIFix(error: Error): void {
    dispatch({
        type: "flexapp-fix-with-ai",
        details: {
            message: error.message,
            stack: error.stack,
            name: error.name,
        },
        capturedAt: Date.now(),
    });
}

function setupGlobalHandlers(): void {
    if (Platform.OS !== "web" || typeof window === "undefined") return;

    window.addEventListener("error", (evt: ErrorEvent) => {
        evt.preventDefault();
        reportException(
            evt.message || "Unknown error",
            "runtime",
            {
                stack: evt.error?.stack,
                file: evt.filename,
                line: evt.lineno,
                column: evt.colno,
            }
        );
    }, true);

    window.addEventListener("unhandledrejection", (evt: PromiseRejectionEvent) => {
        evt.preventDefault();
        reportException(
            evt.reason?.message ?? String(evt.reason),
            "promise",
            { stack: evt.reason?.stack }
        );
    }, true);
}

function interceptConsoleErrors(): () => void {
    const original = console.error;

    console.error = (...args: unknown[]) => {
        original.apply(console, args);

        const message = args.map((a) => {
            if (a instanceof Error) return a.message;
            if (typeof a === "object") {
                try { return JSON.stringify(a); } catch { return String(a); }
            }
            return String(a);
        }).join(" ");

        if (/error|exception|failed|crash|fatal/i.test(message)) {
            reportException(message, "console");
        }
    };

    return () => { console.error = original; };
}

// ============================================================================
// Error Boundary Component
// ============================================================================

export class FlexErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    private cleanupConsole: (() => void) | null = null;

    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    componentDidMount(): void {
        setupGlobalHandlers();
        this.cleanupConsole = interceptConsoleErrors();
    }

    componentWillUnmount(): void {
        this.cleanupConsole?.();
    }

    static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
        this.setState({ errorInfo });

        // Report as FLEXAPP_EXCEPTION
        reportException(error.message, "boundary", {
            stack: error.stack,
            name: error.name,
            componentStack: errorInfo.componentStack || undefined,
        });

        // Also report as flexapp-boundary-error for compatibility
        reportBoundaryError(error, errorInfo.componentStack || undefined);

        this.props.onError?.(error, errorInfo);
    }

    handleRetry = (): void => {
        this.setState({ hasError: false, error: null, errorInfo: null });
    };

    handleFixWithAI = (): void => {
        if (this.state.error) {
            requestAIFix(this.state.error);
        }
    };

    render(): ReactNode {
        if (this.state.hasError) {
            if (this.props.fallback) return this.props.fallback;

            const error = this.state.error;

            return (
                <View style={styles.container}>
                    <View style={styles.card}>
                        <View style={styles.accentBar} />
                        <View style={styles.content}>
                            {/* Header */}
                            <View style={styles.header}>
                                <View>
                                    <Text style={styles.label}>Runtime Error</Text>
                                    <Text style={styles.title}>{error?.name || "Error"}</Text>
                                </View>
                            </View>

                            {/* Error message */}
                            <Text style={styles.message}>
                                {error?.message || "An unexpected error occurred"}
                            </Text>

                            {/* Actions */}
                            <View style={styles.actions}>
                                <TouchableOpacity style={styles.primaryButton} onPress={this.handleFixWithAI}>
                                    <Text style={styles.primaryButtonText}>Fix with AI</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.secondaryButton} onPress={this.handleRetry}>
                                    <Text style={styles.secondaryButtonText}>Retry</Text>
                                </TouchableOpacity>
                            </View>

                            {/* Stack trace in development */}
                            {__DEV__ && error?.stack && (
                                <View style={styles.stackContainer}>
                                    <Text style={styles.stackTrace}>{error.stack}</Text>
                                </View>
                            )}
                        </View>
                    </View>

                    {/* Footer */}
                    <Text style={styles.footer}>FlexApp</Text>
                </View>
            );
        }

        return this.props.children;
    }
}

// ============================================================================
// Styles
// ============================================================================

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#fafafa",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
    },
    card: {
        width: "100%",
        maxWidth: 480,
        flexDirection: "row",
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#e5e5e5",
        backgroundColor: "#fff",
        overflow: "hidden",
    },
    accentBar: {
        width: 6,
        backgroundColor: "#dc2626",
    },
    content: {
        flex: 1,
        padding: 20,
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: 16,
    },
    label: {
        fontSize: 10,
        fontWeight: "600",
        letterSpacing: 0.5,
        textTransform: "uppercase",
        color: "#737373",
        marginBottom: 4,
    },
    title: {
        fontSize: 18,
        fontWeight: "500",
        color: "#171717",
    },
    message: {
        fontSize: 14,
        color: "#737373",
        lineHeight: 20,
        marginBottom: 20,
    },
    actions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    primaryButton: {
        backgroundColor: "#171717",
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 6,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    primaryButtonText: {
        color: "#fff",
        fontSize: 14,
        fontWeight: "500",
    },
    secondaryButton: {
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    secondaryButtonText: {
        color: "#737373",
        fontSize: 14,
    },
    stackContainer: {
        marginTop: 16,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: "#e5e5e5",
    },
    stackTrace: {
        fontSize: 11,
        fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
        color: "#737373",
        lineHeight: 16,
        maxHeight: 350,
        overflowY: "auto",
    },
    footer: {
        marginTop: 16,
        fontSize: 12,
        color: "#a3a3a3",
    },
});

export default FlexErrorBoundary;
`
        },
        {
            path: "metro-transformer.js",
            code: `/**
 * Metro transformer that automatically:
 * 1. Wraps _layout.tsx with FlexErrorBoundary for error handling
 * 2. Injects FlexVisualInspector for element inspection (development only)
 * 3. Adds dataSet attributes to all JSX elements for element inspection
 *    - flexLoc: "filePath:lineNumber:columnNumber" (maps to data-flex-loc)
 *    - flexName: component/tag name (maps to data-flex-name)
 * Uses Babel AST transformations for reliable code modification
 */

const parser = require("@babel/parser");
const traverse = require("@babel/traverse").default;
const generate = require("@babel/generator").default;
const t = require("@babel/types");

const babelTransformer = require("@expo/metro-config/babel-transformer");


/**
 * Checks if the file is the root _layout.tsx
 */
function isRootLayout(filename) {
    return (
        (filename.includes("app/_layout.tsx") ||
            filename.includes("app/_layout.js")) &&
        !filename.includes("app/(") // Exclude grouped layouts
    );
}

/**
 * Checks if the file should have dataSet attributes added
 */
function shouldAddDataAttributes(filename) {
    const ext = filename.split(".").pop();
    return ["ts", "tsx", "js", "jsx"].includes(ext);
}

/**
 * Gets the relative file path from the project root
 */
function getRelativeFilePath(filename) {
    const cwd = process.cwd();
    if (filename.startsWith(cwd)) {
        return filename.slice(cwd.length + 1);
    }
    return filename;
}

/**
 * Parses code with Babel, trying different configurations
 */
function parseCode(code) {
    const parserOptions = {
        sourceType: "module",
        plugins: [
            "jsx",
            "typescript",
            "decorators-legacy",
            "classProperties",
            "classPrivateProperties",
            "classPrivateMethods",
            "exportDefaultFrom",
            "exportNamespaceFrom",
            "dynamicImport",
            "nullishCoalescingOperator",
            "optionalChaining",
            "objectRestSpread",
        ],
    };

    try {
        return parser.parse(code, parserOptions);
    } catch (error) {
        // Try without TypeScript plugin
        const jsOptions = {
            ...parserOptions,
            plugins: parserOptions.plugins.filter((p) => p !== "typescript"),
        };
        return parser.parse(code, jsOptions);
    }
}

/**
 * Adds dataSet attributes to JSX elements for element inspection
 */
function addDataSetAttributes(ast, filePath) {
    const relativeFilePath = getRelativeFilePath(filePath);

    traverse(ast, {
        JSXElement(path) {
            try {
                const node = path.node.openingElement;

                if (!node || !node.name || node.type !== "JSXOpeningElement") {
                    return;
                }

                // Get the tag name
                let tagName = "";
                if (t.isJSXIdentifier(node.name)) {
                    tagName = node.name.name;
                } else if (t.isJSXMemberExpression(node.name)) {
                    tagName = \`\${node.name.object.name}.\${node.name.property.name}\`;
                } else {
                    return;
                }

                // Skip if already has dataSet attribute with our properties
                const hasFlexDataSet = node.attributes.some(
                    (attr) =>
                        t.isJSXAttribute(attr) &&
                        t.isJSXIdentifier(attr.name) &&
                        attr.name.name === "dataSet" &&
                        t.isJSXExpressionContainer(attr.value) &&
                        t.isObjectExpression(attr.value.expression) &&
                        attr.value.expression.properties.some(
                            (prop) =>
                                t.isObjectProperty(prop) &&
                                t.isIdentifier(prop.key) &&
                                prop.key.name === "flexLoc"
                        )
                );

                if (hasFlexDataSet) {
                    return;
                }

                const lineNumber = node.loc?.start.line || 0;
                const colNumber = node.loc?.start.column || 0;

                // Create dataSet properties matching Next.js inspector format
                // flexLoc format: "filePath:lineNumber:columnNumber"
                // flexName: tag/component name
                const dataSetProperties = [
                    t.objectProperty(
                        t.identifier("flexLoc"),
                        t.stringLiteral(\`\${relativeFilePath}:\${lineNumber}:\${colNumber}\`)
                    ),
                    t.objectProperty(
                        t.identifier("flexName"),
                        t.stringLiteral(tagName)
                    ),
                ];

                // Check if there's an existing dataSet attribute to merge with
                const existingDataSetIndex = node.attributes.findIndex(
                    (attr) =>
                        t.isJSXAttribute(attr) &&
                        t.isJSXIdentifier(attr.name) &&
                        attr.name.name === "dataSet"
                );

                if (existingDataSetIndex !== -1) {
                    const existingAttr = node.attributes[existingDataSetIndex];
                    if (
                        t.isJSXExpressionContainer(existingAttr.value) &&
                        t.isObjectExpression(existingAttr.value.expression)
                    ) {
                        // Merge with existing dataSet
                        existingAttr.value.expression.properties.push(
                            ...dataSetProperties
                        );
                    }
                } else {
                    // Create new dataSet attribute
                    const dataSetAttribute = t.jsxAttribute(
                        t.jsxIdentifier("dataSet"),
                        t.jsxExpressionContainer(
                            t.objectExpression(dataSetProperties)
                        )
                    );
                    node.attributes.push(dataSetAttribute);
                }
            } catch (error) {
                // Skip elements that can't be processed
            }
        },
    });
}

/**
 * Wraps the root layout with error boundary, visual inspector, and optional providers
 */
function wrapRootLayout(ast, environment) {
    let originalFunctionName = null;
    let defaultExportPath = null;

    // Find the default export function
    traverse(ast, {
        ExportDefaultDeclaration(path) {
            const declaration = path.node.declaration;
            if (t.isFunctionDeclaration(declaration) && declaration.id) {
                originalFunctionName = declaration.id.name;
                defaultExportPath = path;
            }
        },
    });

    if (!originalFunctionName || !defaultExportPath) {
        return false;
    }

    // Remove 'export default' from the original function
    const originalFunction = defaultExportPath.node.declaration;
    defaultExportPath.replaceWith(originalFunction);

    // Build wrapper imports and components
    // Wrappers are applied in reverse order (last one wraps outermost)
    const wrappers = [];
    const siblings = []; // Components to render alongside the main content

    // Always add ErrorBoundary as outermost wrapper (added last, wraps everything)
    if (environment === "development") {
        wrappers.push({
            importName: "FlexErrorBoundary",
            importPath: "@/components/ErrorBoundary",
            isDefault: true,
        });

        // Add VisualInspector as a sibling (rendered alongside main content)
        siblings.push({
            importName: "FlexVisualInspector",
            importPath: "@/components/VisualInspector",
            isDefault: true,
        });
    }

    // Add imports at the top of the file
    traverse(ast, {
        Program(path) {
            // Add wrapper imports
            for (const wrapper of wrappers) {
                let importDeclaration;
                if (wrapper.isDefault) {
                    // Default import: import FlexErrorBoundary from "@/components/ErrorBoundary"
                    importDeclaration = t.importDeclaration(
                        [t.importDefaultSpecifier(t.identifier(wrapper.importName))],
                        t.stringLiteral(wrapper.importPath)
                    );
                } else {
                    // Named import: import { Name } from "path"
                    importDeclaration = t.importDeclaration(
                        [
                            t.importSpecifier(
                                t.identifier(wrapper.importName),
                                t.identifier(wrapper.importName)
                            ),
                        ],
                        t.stringLiteral(wrapper.importPath)
                    );
                }
                path.node.body.unshift(importDeclaration);
            }

            // Add sibling component imports
            for (const sibling of siblings) {
                let importDeclaration;
                if (sibling.isDefault) {
                    importDeclaration = t.importDeclaration(
                        [t.importDefaultSpecifier(t.identifier(sibling.importName))],
                        t.stringLiteral(sibling.importPath)
                    );
                } else {
                    importDeclaration = t.importDeclaration(
                        [
                            t.importSpecifier(
                                t.identifier(sibling.importName),
                                t.identifier(sibling.importName)
                            ),
                        ],
                        t.stringLiteral(sibling.importPath)
                    );
                }
                path.node.body.unshift(importDeclaration);
            }
        },
    });

    // Create the original component JSX
    const originalComponentJSX = t.jsxElement(
        t.jsxOpeningElement(t.jsxIdentifier(originalFunctionName), [], true),
        null,
        [],
        true
    );

    // Create sibling component elements
    const siblingElements = siblings.map((sibling) =>
        t.jsxElement(
            t.jsxOpeningElement(t.jsxIdentifier(sibling.importName), [], true),
            null,
            [],
            true
        )
    );

    // Combine original component with siblings using a Fragment
    let contentJSX;
    if (siblingElements.length > 0) {
        // Use React Fragment to group multiple children: <><OriginalComponent /><Sibling1 /><Sibling2 /></>
        contentJSX = t.jsxFragment(
            t.jsxOpeningFragment(),
            t.jsxClosingFragment(),
            [originalComponentJSX, ...siblingElements]
        );
    } else {
        contentJSX = originalComponentJSX;
    }

    // Wrap with each wrapper component
    let wrappedJSX = contentJSX;
    for (const wrapper of wrappers) {
        wrappedJSX = t.jsxElement(
            t.jsxOpeningElement(t.jsxIdentifier(wrapper.importName), [], false),
            t.jsxClosingElement(t.jsxIdentifier(wrapper.importName)),
            [wrappedJSX],
            false
        );
    }

    // Create the wrapper function
    const wrapperFunction = t.functionDeclaration(
        t.identifier("FlexRootLayoutWrapper"),
        [],
        t.blockStatement([t.returnStatement(wrappedJSX)])
    );

    // Add export default for the wrapper
    const exportDefault = t.exportDefaultDeclaration(wrapperFunction);

    // Add the wrapper function at the end
    traverse(ast, {
        Program(path) {
            path.node.body.push(exportDefault);
        },
    });

    return true;
}

/**
 * Transforms source code by adding dataSet attributes and Flex providers
 */
function transformSource(src, filename, environment) {
    try {
        const ast = parseCode(src);
        const isLayout = isRootLayout(filename);

        // Add dataSet attributes to all JSX elements (only in development)
        if (environment === "development" && shouldAddDataAttributes(filename)) {
            addDataSetAttributes(ast, filename);
        }

        // Wrap root layout with error boundary and providers
        if (isLayout) {
            wrapRootLayout(ast, environment);
        }

        // Generate code from AST
        const output = generate(ast, {
            retainLines: true,
            compact: false,
            jsescOption: { minimal: true },
        });

        return output.code;
    } catch (error) {
        // If transformation fails, return original source
        return src;
    }
}

async function transform(props) {
    const environment =
        (props.options?.dev ?? process.env.NODE_ENV === "development")
            ? "development"
            : "production";

    const shouldTransform =
        isRootLayout(props.filename) ||
        (environment === "development" && shouldAddDataAttributes(props.filename));

    if (shouldTransform) {
        const transformedSrc = transformSource(
            props.src,
            props.filename,
            environment
        );
        return babelTransformer.transform({ ...props, src: transformedSrc });
    }

    return babelTransformer.transform(props);
}

module.exports = { transform };
`
        },
        {
            path: "metro.config.js",
            code: `const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);

module.exports = {
    ...config,
    transformer: {
        ...config.transformer,
        babelTransformerPath: require.resolve(
            './metro-transformer.js',
        ),
    }
}`
        }
    ]
}