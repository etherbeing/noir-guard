import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import FolderTree from '../components/FolderTree'
import { Folder, VaultCredential } from '../models'

const mockFolders: Folder[] = [
  { id: 'root', name: 'Root', parentId: null },
  { id: 'folder1', name: 'Folder 1', parentId: 'root' },
  { id: 'folder2', name: 'Folder 2', parentId: 'root' },
]

const mockFavoriteCredentials: VaultCredential[] = [
  {
    id: 'cred1',
    name: 'Pinned Site',
    username: 'user',
    password: 'pass',
    folderId: 'folder1',
    createdAt: '2023-01-01T00:00:00.000Z',
    updatedAt: '2023-01-01T00:00:00.000Z',
    favorite: true
  }
]

describe('FolderTree', () => {
  const mockOnSelect = vi.fn()
  const mockOnCreate = vi.fn()
  const mockOnContextMenu = vi.fn()
  const mockOnDropCredential = vi.fn()
  const mockOnSelectFavoriteCredential = vi.fn()
  const mockOnToggleFolderFavorite = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders folder tree', () => {
    render(
      <FolderTree
        folders={mockFolders}
        selectedFolderId="root"
        credentialCounts={{ root: 1, folder1: 2, folder2: 0 }}
        favoriteFolders={[mockFolders[1]]}
        favoriteCredentials={mockFavoriteCredentials}
        onSelectFolder={mockOnSelect}
        onCreateFolder={mockOnCreate}
        onContextMenu={mockOnContextMenu}
        onDropCredential={mockOnDropCredential}
        onSelectFavoriteCredential={mockOnSelectFavoriteCredential}
        onToggleFolderFavorite={mockOnToggleFolderFavorite}
      />
    )

    expect(screen.getByRole('button', { name: /^root/i })).toBeInTheDocument()
    expect(screen.getAllByText('Folder 1').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /^folder 2/i })).toBeInTheDocument()
  })

  it('calls onSelectFolder when folder is clicked', () => {
    render(
      <FolderTree
        folders={mockFolders}
        selectedFolderId="root"
        credentialCounts={{ root: 1, folder1: 2, folder2: 0 }}
        favoriteFolders={[mockFolders[1]]}
        favoriteCredentials={mockFavoriteCredentials}
        onSelectFolder={mockOnSelect}
        onCreateFolder={mockOnCreate}
        onContextMenu={mockOnContextMenu}
        onDropCredential={mockOnDropCredential}
        onSelectFavoriteCredential={mockOnSelectFavoriteCredential}
        onToggleFolderFavorite={mockOnToggleFolderFavorite}
      />
    )

    fireEvent.click(screen.getAllByRole('button', { name: /^folder 1/i })[1])
    expect(mockOnSelect).toHaveBeenCalledWith('folder1')
  })

  it('calls onContextMenu on right click', () => {
    render(
      <FolderTree
        folders={mockFolders}
        selectedFolderId="root"
        credentialCounts={{ root: 1, folder1: 2, folder2: 0 }}
        favoriteFolders={[mockFolders[1]]}
        favoriteCredentials={mockFavoriteCredentials}
        onSelectFolder={mockOnSelect}
        onCreateFolder={mockOnCreate}
        onContextMenu={mockOnContextMenu}
        onDropCredential={mockOnDropCredential}
        onSelectFavoriteCredential={mockOnSelectFavoriteCredential}
        onToggleFolderFavorite={mockOnToggleFolderFavorite}
      />
    )

    fireEvent.contextMenu(screen.getAllByRole('button', { name: /^folder 1/i })[1])
    expect(mockOnContextMenu).toHaveBeenCalledWith('folder1', expect.any(Number), expect.any(Number))
  })

  it('calls onCreateFolder from the new folder button', () => {
    render(
      <FolderTree
        folders={mockFolders}
        selectedFolderId="root"
        credentialCounts={{ root: 1, folder1: 2, folder2: 0 }}
        favoriteFolders={[mockFolders[1]]}
        favoriteCredentials={mockFavoriteCredentials}
        onSelectFolder={mockOnSelect}
        onCreateFolder={mockOnCreate}
        onContextMenu={mockOnContextMenu}
        onDropCredential={mockOnDropCredential}
        onSelectFavoriteCredential={mockOnSelectFavoriteCredential}
        onToggleFolderFavorite={mockOnToggleFolderFavorite}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /new folder/i }))
    expect(mockOnCreate).toHaveBeenCalledWith('root')
  })

  it('renders quick access favorites', () => {
    render(
      <FolderTree
        folders={mockFolders}
        selectedFolderId="root"
        credentialCounts={{ root: 1, folder1: 2, folder2: 0 }}
        favoriteFolders={[mockFolders[1]]}
        favoriteCredentials={mockFavoriteCredentials}
        onSelectFolder={mockOnSelect}
        onCreateFolder={mockOnCreate}
        onContextMenu={mockOnContextMenu}
        onDropCredential={mockOnDropCredential}
        onSelectFavoriteCredential={mockOnSelectFavoriteCredential}
        onToggleFolderFavorite={mockOnToggleFolderFavorite}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /pinned site/i }))
    expect(mockOnSelectFavoriteCredential).toHaveBeenCalledWith('cred1')
  })

  it('toggles folder expansion and favorites, including keyboard interaction', () => {
    render(
      <FolderTree
        folders={mockFolders}
        selectedFolderId="root"
        credentialCounts={{ root: 1, folder1: 2, folder2: 0 }}
        favoriteFolders={[mockFolders[1]]}
        favoriteCredentials={mockFavoriteCredentials}
        onSelectFolder={mockOnSelect}
        onCreateFolder={mockOnCreate}
        onContextMenu={mockOnContextMenu}
        onDropCredential={mockOnDropCredential}
        onSelectFavoriteCredential={mockOnSelectFavoriteCredential}
        onToggleFolderFavorite={mockOnToggleFolderFavorite}
      />
    )

    fireEvent.click(screen.getByLabelText(/collapse root/i))
    expect(screen.queryByRole('button', { name: /^folder 2/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByLabelText(/expand root/i))
    expect(screen.getByRole('button', { name: /^folder 2/i })).toBeInTheDocument()

    const favoriteToggle = screen.getAllByLabelText(/folder 1 .*favorites/i)[0]
    fireEvent.click(favoriteToggle)
    fireEvent.keyDown(favoriteToggle, { key: 'Enter' })
    expect(mockOnToggleFolderFavorite).toHaveBeenCalledTimes(2)
    expect(mockOnToggleFolderFavorite).toHaveBeenCalledWith('folder1')
  })

  it('drops credentials onto folders and hides quick access when empty', () => {
    render(
      <FolderTree
        folders={mockFolders}
        selectedFolderId="root"
        credentialCounts={{ root: 1, folder1: 2, folder2: 0 }}
        favoriteFolders={[]}
        favoriteCredentials={[]}
        onSelectFolder={mockOnSelect}
        onCreateFolder={mockOnCreate}
        onContextMenu={mockOnContextMenu}
        onDropCredential={mockOnDropCredential}
        onSelectFavoriteCredential={mockOnSelectFavoriteCredential}
        onToggleFolderFavorite={mockOnToggleFolderFavorite}
      />
    )

    expect(screen.queryByText('Quick Access')).not.toBeInTheDocument()

    fireEvent.drop(screen.getByRole('button', { name: /^folder 2/i }), {
      dataTransfer: {
        getData: vi.fn().mockReturnValue('cred1')
      }
    })

    expect(mockOnDropCredential).toHaveBeenCalledWith('cred1', 'folder2')
  })

  it('supports drag-over and keyboard expansion with space', () => {
    render(
      <FolderTree
        folders={mockFolders}
        selectedFolderId="root"
        credentialCounts={{ root: 1, folder1: 2, folder2: 0 }}
        favoriteFolders={[]}
        favoriteCredentials={[]}
        onSelectFolder={mockOnSelect}
        onCreateFolder={mockOnCreate}
        onContextMenu={mockOnContextMenu}
        onDropCredential={mockOnDropCredential}
        onSelectFavoriteCredential={mockOnSelectFavoriteCredential}
        onToggleFolderFavorite={mockOnToggleFolderFavorite}
      />
    )

    const folderButton = screen.getByRole('button', { name: /^folder 2/i })
    fireEvent.dragOver(folderButton)

    const chevron = screen.getByLabelText(/collapse root/i)
    fireEvent.keyDown(chevron, { key: ' ' })
    expect(screen.queryByRole('button', { name: /^folder 2/i })).not.toBeInTheDocument()
  })
})
