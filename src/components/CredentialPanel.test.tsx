import { render, screen, fireEvent } from '@testing-library/react'
import { vi } from 'vitest'
import CredentialPanel from '../components/CredentialPanel'
import { VaultCredential, Folder } from '../models'

describe('CredentialPanel', () => {
  const mockCredentials: VaultCredential[] = [
    {
      id: '1',
      name: 'Test Site',
      username: 'user1',
      password: 'pass1',
      url: 'https://example.com/login',
      folderId: 'root',
      createdAt: '2023-01-01T00:00:00.000Z',
      updatedAt: '2023-01-01T00:00:00.000Z',
      history: [{
        id: 'history-1',
        timestamp: '2022-12-01T00:00:00.000Z',
        action: 'updated',
        name: 'Test Site',
        username: 'user1',
        password: 'old-pass',
        folderId: 'root'
      }],
      favorite: true,
      lastUsedAt: '2023-01-03T00:00:00.000Z'
    }
  ]

  const mockFolders: Folder[] = [
    { id: 'root', name: 'Root', parentId: null },
    { id: 'folder1', name: 'Folder 1', parentId: 'root' }
  ]

  const mockProps = {
    title: 'Root',
    viewMode: 'grid' as const,
    setViewMode: vi.fn(),
    searchQuery: '',
    setSearchQuery: vi.fn(),
    sortField: 'name' as const,
    sortOrder: 'asc' as const,
    setSortField: vi.fn(),
    setSortOrder: vi.fn(),
    visibleFolders: mockFolders.slice(1),
    visibleCredentials: mockCredentials,
    folders: mockFolders,
    selectedFolderIds: [],
    favoritesCount: 1,
    staleCount: 0,
    duplicatePasswords: { duplicates: [], totalDuplicates: 0 },
    identityStats: [{ identity: 'user1', type: 'username' as const, count: 1 }],
    currentPathLabel: 'Root',
    passwordStrength: null,
    highlightedCredentialId: null,
    syncStatus: 'local-only',
    conflictCount: 0,
    lastSnapshotAt: undefined,
    onShareRequest: vi.fn(),
    onImportRequest: vi.fn(),
    onGeneratePassword: vi.fn(),
    onGeneratePasswordForComposer: vi.fn(),
    onAddCredential: vi.fn(),
    onShowComposer: vi.fn(),
    onRotationWizardRequest: vi.fn(),
    onSnapshotRequest: vi.fn(),
    onHistoryRequest: vi.fn(),
    onFolderContextMenu: vi.fn(),
    onCredentialContextMenu: vi.fn(),
    onCopyCredential: vi.fn(),
    onOpenFolder: vi.fn(),
    onToggleFolderSelection: vi.fn(),
    onToggleFolderFavorite: vi.fn(),
    onToggleCredentialFavorite: vi.fn(),
    onFolderPropertiesRequest: vi.fn(),
    onCredentialPropertiesRequest: vi.fn(),
    selectedCredentialIds: [],
    onToggleCredentialSelection: vi.fn(),
    onBulkFavorite: vi.fn(),
    onBulkDelete: vi.fn(),
    onBulkShare: vi.fn(),
    onClearSelection: vi.fn(),
    checkPasswordStrength: vi.fn(),
    composerPassword: '',
    setComposerPassword: vi.fn(),
    composerCredentialKind: 'generic' as const,
    setComposerCredentialKind: vi.fn(),
    composerConnectionConfig: {},
    setComposerConnectionConfig: vi.fn(),
    composerAddressPlaceholder: 'Identifier, account URL, or hostname',
    credentialKindOptions: [
      { value: 'generic' as const, label: 'Generic' },
      {
        value: 'ssh' as const,
        label: 'SSH',
        usageVariants: [{ value: 'ssh', label: 'SSH command' }]
      },
      {
        value: 'postgres' as const,
        label: 'Postgres',
        usageVariants: [{ value: 'psql', label: 'psql' }]
      },
      {
        value: 'http-basic' as const,
        label: 'HTTP Basic',
        usageVariants: [{ value: 'curl', label: 'curl' }]
      }
    ]
  }

  const identityProps = {
    ...mockProps,
    viewMode: 'identities' as const
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders credentials and folders in grid view', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    expect(screen.getByText('Test Site')).toBeInTheDocument()
    expect(screen.getByText('Folder 1')).toBeInTheDocument()
  })

  it('renders identities view', () => {
    render(<CredentialPanel {...identityProps} />)
    expect(screen.getByText('Identity usage')).toBeInTheDocument()
    expect(screen.getByText('user1')).toBeInTheDocument()
  })

  it('calls setViewMode when toggling views', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    fireEvent.click(screen.getByText('Identities'))
    expect(mockProps.setViewMode).toHaveBeenCalledWith('identities')
  })

  it('calls onGeneratePassword when button clicked', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    fireEvent.click(screen.getByText('Generator'))
    expect(mockProps.onGeneratePassword).toHaveBeenCalled()
  })

  it('opens the composer and backup modal from the toolbar', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    fireEvent.click(screen.getByText('New credential'))
    fireEvent.click(screen.getByText('Backup'))
    expect(mockProps.onShowComposer).toHaveBeenCalled()
    expect(mockProps.onSnapshotRequest).toHaveBeenCalled()
  })

  it('calls onShareRequest when Share button clicked', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    fireEvent.click(screen.getByText('Share'))
    expect(mockProps.onShareRequest).toHaveBeenCalled()
  })

  it('calls onImportRequest when Import button clicked', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    fireEvent.click(screen.getByText('Import'))
    expect(mockProps.onImportRequest).toHaveBeenCalled()
  })

  it('calls rotation wizard request when button clicked', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    fireEvent.click(screen.getByText('Rotation plan'))
    expect(mockProps.onRotationWizardRequest).toHaveBeenCalled()
  })

  it('calls setSearchQuery when typing in search', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    const searchInput = screen.getByPlaceholderText('Search folders, credentials, usernames, or URLs')
    fireEvent.change(searchInput, { target: { value: 'test' } })
    expect(mockProps.setSearchQuery).toHaveBeenCalledWith('test')
  })

  it('calls setSortField when changing sort', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    fireEvent.change(screen.getByLabelText('Sort explorer items'), { target: { value: 'updated' } })
    expect(mockProps.setSortField).toHaveBeenCalledWith('updated')
    expect(mockProps.setSortOrder).toHaveBeenCalledWith('asc')
  })

  it('calls onCopyCredential when copy button clicked', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    fireEvent.click(screen.getByText('Copy password'))
    expect(mockProps.onCopyCredential).toHaveBeenCalledWith('1', 'pass1')
  })

  it('shows empty state when there are no explorer items', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" visibleFolders={[]} visibleCredentials={[]} />)
    expect(screen.getByText('Nothing is here yet')).toBeInTheDocument()
  })

  it('shows bulk actions when credentials are selected', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" selectedCredentialIds={['1']} />)
    expect(screen.getByText('1 selected')).toBeInTheDocument()
  })

  it('calls history request from tile action', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    fireEvent.click(screen.getByText('History'))
    expect(mockProps.onHistoryRequest).toHaveBeenCalledWith('1')
  })

  it('shows duplicate password message in identities view', () => {
    render(
      <CredentialPanel
        {...identityProps}
        duplicatePasswords={{ duplicates: [{ password: 'pass1', credentials: ['Test Site'] }], totalDuplicates: 1 }}
      />
    )
    expect(screen.getByText('Password duplicates')).toBeInTheDocument()
  })

  it('toggles sort order when selecting the current sort option', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    fireEvent.change(screen.getByLabelText('Sort explorer items'), { target: { value: 'name' } })
    expect(mockProps.setSortOrder).toHaveBeenCalledWith('desc')
  })

  it('shows conflict and snapshot metadata in the hero and empty state', () => {
    render(
      <CredentialPanel
        {...mockProps}
        viewMode="grid"
        visibleFolders={[]}
        visibleCredentials={[]}
        conflictCount={2}
        lastSnapshotAt="2024-01-02T00:00:00.000Z"
      />
    )

    expect(screen.getByText('2 conflicts')).toBeInTheDocument()
    expect(screen.getByText(/Last snapshot:/i)).toBeInTheDocument()
  })

  it('supports folder tile selection, open, favorite, context menu, and properties', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)

    fireEvent.click(screen.getByText('Folder 1'))
    expect(mockProps.onToggleFolderSelection).toHaveBeenCalledWith('folder1', true)

    const folderTile = screen.getByText('Folder 1').closest('article')
    expect(folderTile).toBeTruthy()
    fireEvent.doubleClick(folderTile!)
    expect(mockProps.onOpenFolder).toHaveBeenCalledWith('folder1')

    fireEvent.click(screen.getByRole('button', { name: /add folder 1 to favorites/i }))
    expect(mockProps.onToggleFolderFavorite).toHaveBeenCalledWith('folder1')

    fireEvent.contextMenu(folderTile!)
    expect(mockProps.onFolderContextMenu).toHaveBeenCalledWith('folder1', expect.any(Number), expect.any(Number))

    fireEvent.click(screen.getAllByRole('button', { name: 'Properties' })[0])
    expect(mockProps.onFolderPropertiesRequest).toHaveBeenCalledWith('folder1')
  })

  it('supports credential tile selection, favorite toggle, drag, context menu, and properties', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" selectedCredentialIds={['1']} />)

    fireEvent.click(screen.getByRole('checkbox', { name: /select test site/i }))
    expect(mockProps.onToggleCredentialSelection).toHaveBeenCalledWith('1', false)

    fireEvent.click(screen.getByRole('button', { name: /remove test site from favorites/i }))
    expect(mockProps.onToggleCredentialFavorite).toHaveBeenCalledWith('1')

    const credentialTile = screen.getByText('Test Site').closest('article')
    expect(credentialTile).toBeTruthy()
    const setData = vi.fn()
    fireEvent.dragStart(credentialTile!, { dataTransfer: { setData } })
    expect(setData).toHaveBeenCalledWith('text/plain', '1')

    fireEvent.contextMenu(credentialTile!)
    expect(mockProps.onCredentialContextMenu).toHaveBeenCalledWith('1', expect.any(Number), expect.any(Number))

    fireEvent.doubleClick(credentialTile!)
    expect(mockProps.onCredentialPropertiesRequest).toHaveBeenCalledWith('1')
  })

  it('renders credential review state when url and usage history are missing', () => {
    render(
      <CredentialPanel
        {...mockProps}
        viewMode="grid"
        visibleCredentials={[
          {
            ...mockCredentials[0],
            favorite: false,
            history: [],
            lastUsedAt: undefined,
            url: undefined
          }
        ]}
      />
    )

    expect(screen.getByText('0 versions')).toBeInTheDocument()
    expect(screen.getByText('Review')).toBeInTheDocument()
  })

  it('falls back to raw url strings when a credential address is not a valid URL', () => {
    render(
      <CredentialPanel
        {...mockProps}
        viewMode="grid"
        visibleCredentials={[
          {
            ...mockCredentials[0],
            url: 'not-a-valid-url'
          }
        ]}
      />
    )

    expect(screen.getByText('not-a-valid-url')).toBeInTheDocument()
  })

  it('runs bulk actions for mixed selection', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" selectedCredentialIds={['1']} selectedFolderIds={['folder1']} />)

    fireEvent.click(screen.getByText('Share selected'))
    fireEvent.click(screen.getByText('Favorite selected'))
    fireEvent.click(screen.getByText('Delete selected'))
    fireEvent.click(screen.getByText('Clear'))

    expect(mockProps.onBulkShare).toHaveBeenCalled()
    expect(mockProps.onBulkFavorite).toHaveBeenCalled()
    expect(mockProps.onBulkDelete).toHaveBeenCalled()
    expect(mockProps.onClearSelection).toHaveBeenCalled()
  })

  it('shows empty identity states when no identities or duplicates exist', () => {
    render(
      <CredentialPanel
        {...identityProps}
        identityStats={[]}
        duplicatePasswords={{ duplicates: [], totalDuplicates: 0 }}
      />
    )

    expect(screen.getByText('No identities in this folder yet.')).toBeInTheDocument()
    expect(screen.getByText('No duplicate passwords detected in the current folder.')).toBeInTheDocument()
  })

  it('shows composer strength meter and submits the quick composer form', () => {
    render(
      <CredentialPanel
        {...mockProps}
        viewMode="grid"
        passwordStrength={{ score: 4, entropy: 120 }}
        composerPassword="seeded"
      />
    )

    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'next-pass' } })
    expect(mockProps.setComposerPassword).toHaveBeenCalledWith('next-pass')
    expect(mockProps.checkPasswordStrength).toHaveBeenCalledWith('next-pass')
    expect(screen.getByText('Strong')).toBeInTheDocument()
    expect(screen.getByText('120 bits')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Generate'))
    expect(mockProps.onGeneratePasswordForComposer).toHaveBeenCalled()

    fireEvent.submit(screen.getByRole('button', { name: /save credential/i }).closest('form')!)
    expect(mockProps.onAddCredential).toHaveBeenCalled()
  })

  it('opens a folder from the tile action button', () => {
    render(<CredentialPanel {...mockProps} viewMode="grid" />)
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(mockProps.onOpenFolder).toHaveBeenCalledWith('folder1')
  })

  it('renders ssh-specific composer fields and updates connection config', () => {
    render(
      <CredentialPanel
        {...mockProps}
        viewMode="grid"
        composerCredentialKind="ssh"
        composerConnectionConfig={{ host: '', port: '', path: '', sshKeyPath: '', usageVariant: 'ssh' }}
      />
    )

    expect(screen.getByPlaceholderText('Host')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Remote path or endpoint')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('SSH key path')).toBeInTheDocument()
    expect(screen.getByLabelText('Usage example format')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Credential kind'), { target: { value: 'ssh' } })
    expect(mockProps.setComposerCredentialKind).toHaveBeenCalledWith('ssh')

    fireEvent.change(screen.getByPlaceholderText('Host'), { target: { value: 'srv.local' } })
    expect(mockProps.setComposerConnectionConfig).toHaveBeenCalledWith(expect.objectContaining({ host: 'srv.local' }))

    fireEvent.change(screen.getByLabelText('Usage example format'), { target: { value: 'ssh' } })
    expect(mockProps.setComposerConnectionConfig).toHaveBeenCalledWith(expect.objectContaining({ usageVariant: 'ssh' }))
  })

  it('renders database and tls composer fields for postgres connections', () => {
    render(
      <CredentialPanel
        {...mockProps}
        viewMode="grid"
        composerCredentialKind="postgres"
        composerConnectionConfig={{ host: '', port: '', database: '', tls: false, usageVariant: 'psql' }}
      />
    )

    expect(screen.getByPlaceholderText('Database')).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Database'), { target: { value: 'vault' } })
    expect(mockProps.setComposerConnectionConfig).toHaveBeenCalledWith(expect.objectContaining({ database: 'vault' }))

    fireEvent.click(screen.getByRole('checkbox', { name: 'TLS' }))
    expect(mockProps.setComposerConnectionConfig).toHaveBeenCalledWith(expect.objectContaining({ tls: true }))
  })

  it('renders protocol and path fields for http basic credentials', () => {
    render(
      <CredentialPanel
        {...mockProps}
        viewMode="grid"
        composerCredentialKind="http-basic"
        composerConnectionConfig={{ host: '', port: '', path: '', protocol: '', tls: false, usageVariant: 'curl' }}
      />
    )

    expect(screen.getByPlaceholderText('Protocol (https)')).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Protocol (https)'), { target: { value: 'https' } })
    expect(mockProps.setComposerConnectionConfig).toHaveBeenCalledWith(expect.objectContaining({ protocol: 'https' }))
  })

  it('hides usage variants when a non-generic kind does not define them', () => {
    render(
      <CredentialPanel
        {...mockProps}
        viewMode="grid"
        composerCredentialKind={'telnet' as any}
        credentialKindOptions={[
          ...mockProps.credentialKindOptions,
          { value: 'telnet' as any, label: 'Telnet' }
        ]}
      />
    )

    expect(screen.queryByLabelText('Usage example format')).not.toBeInTheDocument()
  })
})
