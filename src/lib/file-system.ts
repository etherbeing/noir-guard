type FilePickerAcceptMap = Record<string, string[]>;

type FilePickerOptions = {
  multiple?: boolean;
  description: string;
  accept: FilePickerAcceptMap;
};

type PickedTextFile = {
  name: string;
  text: string;
  arrayBuffer: ArrayBuffer;
  type: string;
};

type SaveTextFileOptions = {
  suggestedName: string;
  description: string;
  content: string;
  mimeType: string;
  accept: FilePickerAcceptMap;
};

type FilePickerHandle = {
  name: string;
  getFile: () => Promise<File>;
};

type SaveFileHandle = {
  createWritable: () => Promise<{
    write: (data: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
};

type WindowWithFileSystemAccess = Window & {
  showOpenFilePicker?: (options: {
    multiple?: boolean;
    excludeAcceptAllOption?: boolean;
    types?: Array<{
      description?: string;
      accept: FilePickerAcceptMap;
    }>;
  }) => Promise<FilePickerHandle[]>;
  showSaveFilePicker?: (options: {
    suggestedName?: string;
    excludeAcceptAllOption?: boolean;
    types?: Array<{
      description?: string;
      accept: FilePickerAcceptMap;
    }>;
  }) => Promise<SaveFileHandle>;
};

/**
 * Tries to open the operating system file picker and returns text files when available.
 * Returning `null` means the platform does not expose this picker API, so the caller
 * should use a hidden `<input type="file">` fallback instead.
 */
export const pickTextFiles = async (options: FilePickerOptions): Promise<PickedTextFile[] | null> => {
  if (typeof window === 'undefined') return null;

  const runtimeWindow = window as WindowWithFileSystemAccess;
  if (!runtimeWindow.showOpenFilePicker) {
    return null;
  }

  const handles = await runtimeWindow.showOpenFilePicker({
    multiple: options.multiple,
    excludeAcceptAllOption: false,
    types: [{ description: options.description, accept: options.accept }]
  });

  return Promise.all(
    handles.map(async (handle) => {
      const file = await handle.getFile();
      return {
        name: file.name || handle.name,
        text: await file.text(),
        arrayBuffer: await file.arrayBuffer(),
        type: file.type
      };
    })
  );
};

/**
 * Tries to save text through the operating system save dialog.
 * Returning `false` means the environment has no system save dialog, so the caller
 * should fall back to a browser download.
 */
export const saveTextFile = async (options: SaveTextFileOptions): Promise<boolean> => {
  if (typeof window === 'undefined') return false;

  const runtimeWindow = window as WindowWithFileSystemAccess;
  if (!runtimeWindow.showSaveFilePicker) {
    return false;
  }

  const handle = await runtimeWindow.showSaveFilePicker({
    suggestedName: options.suggestedName,
    excludeAcceptAllOption: false,
    types: [{ description: options.description, accept: options.accept }]
  });
  const writable = await handle.createWritable();
  await writable.write(options.content);
  await writable.close();
  return true;
};

/**
 * Downloads text content with a normal browser link when no system save dialog is available.
 */
export const downloadTextFile = (suggestedName: string, content: string, mimeType: string) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = suggestedName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
