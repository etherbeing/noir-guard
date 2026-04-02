import React from 'react';
import { ChevronDown, ChevronRight, FolderClosed, Lock, Sparkles, Star } from 'lucide-react';
import { Folder, VaultCredential } from '../models';
import { Button } from './ui/button';

type FolderTreeProps = {
  folders: Folder[];
  selectedFolderId: string;
  credentialCounts: Record<string, number>;
  favoriteFolders: Folder[];
  favoriteCredentials: VaultCredential[];
  onSelectFolder: (folderId: string) => void;
  onCreateFolder: (parentId: string) => void;
  onContextMenu: (folderId: string, x: number, y: number) => void;
  onDropCredential: (credentialId: string, folderId: string) => void;
  onSelectFavoriteCredential: (credentialId: string) => void;
  onToggleFolderFavorite: (folderId: string) => void;
};

type TreeRow = Folder & { children: TreeRow[] };

const buildTree = (folders: Folder[], parentId: string | null): TreeRow[] =>
  folders
    .filter((folder) => folder.parentId === parentId)
    .map((folder) => ({ ...folder, children: buildTree(folders, folder.id) }));

const FolderBadge = ({ icon, favorite }: { icon?: string; favorite?: boolean }) => (
  <span className={`glass-icon glass-icon-sm ${favorite ? 'is-favorite' : ''}`} aria-hidden="true">
    {icon ? <span className="icon-glyph">{icon}</span> : <FolderClosed size={16} />}
  </span>
);

const FolderTree: React.FC<FolderTreeProps> = ({
  folders,
  selectedFolderId,
  credentialCounts,
  favoriteFolders,
  favoriteCredentials,
  onSelectFolder,
  onCreateFolder,
  onContextMenu,
  onDropCredential,
  onSelectFavoriteCredential,
  onToggleFolderFavorite
}) => {
  const tree = buildTree(folders, null);
  const [expandedFolderIds, setExpandedFolderIds] = React.useState<string[]>(['root']);

  const toggleExpanded = (folderId: string) => {
    setExpandedFolderIds((current) =>
      current.includes(folderId) ? current.filter((id) => id !== folderId) : [...current, folderId]
    );
  };

  const renderNode = (node: TreeRow, level = 0) => {
    const isSelected = selectedFolderId === node.id;
    const isExpanded = expandedFolderIds.includes(node.id);
    const hasChildren = node.children.length > 0;

    return (
      <li key={node.id} className="folder-tree-node">
        <button
          type="button"
          className={`folder-tree-item ${isSelected ? 'is-selected' : ''}`}
          style={{ paddingLeft: `${0.85 + level * 0.95}rem` }}
          onClick={() => onSelectFolder(node.id)}
          onContextMenu={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onContextMenu(node.id, event.clientX, event.clientY);
          }}
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDrop={(event) => {
            event.preventDefault();
            const credentialId = event.dataTransfer.getData('text/plain');
            if (credentialId) {
              onDropCredential(credentialId, node.id);
            }
          }}
        >
          <span
            role="button"
            tabIndex={hasChildren ? 0 : -1}
            className={`folder-tree-chevron ${hasChildren ? 'is-visible' : 'is-hidden'} ${isExpanded ? 'is-expanded' : ''}`}
            aria-label={isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
            onClick={(event) => {
              event.stopPropagation();
              if (hasChildren) toggleExpanded(node.id);
            }}
            onKeyDown={(event) => {
              if ((event.key === 'Enter' || event.key === ' ') && hasChildren) {
                event.preventDefault();
                event.stopPropagation();
                toggleExpanded(node.id);
              }
            }}
          >
            <span className="folder-tree-chevron-icon" aria-hidden="true">
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </span>
          </span>
          <FolderBadge icon={node.icon} favorite={node.favorite} />
          <span className="folder-tree-label">{node.name}</span>
          <span
            role="button"
            tabIndex={0}
            className={`favorite-toggle tree-favorite-toggle ${node.favorite ? 'is-active' : ''}`}
            aria-label={`${node.favorite ? 'Remove' : 'Add'} ${node.name} ${node.favorite ? 'from' : 'to'} favorites`}
            onClick={(event) => {
              event.stopPropagation();
              onToggleFolderFavorite(node.id);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                event.stopPropagation();
                onToggleFolderFavorite(node.id);
              }
            }}
          >
            <Star size={12} fill={node.favorite ? 'currentColor' : 'none'} />
          </span>
          <span className="folder-tree-count">{credentialCounts[node.id] ?? 0}</span>
        </button>
        {hasChildren && isExpanded ? <ul className="folder-tree-list">{node.children.map((child) => renderNode(child, level + 1))}</ul> : null}
      </li>
    );
  };

  return (
    <div className="sidebar-card glow-card">
      <div className="sidebar-card-header">
        <div>
          <p className="eyebrow">
            <Sparkles size={12} aria-hidden="true" />
            Explorer
          </p>
          <h2>Folders</h2>
        </div>
        <Button size="sm" className="glass-button" onClick={() => onCreateFolder(selectedFolderId)}>
          New folder
        </Button>
      </div>
      {(favoriteFolders.length || favoriteCredentials.length) ? (
        <div className="favorites-rail">
          <p className="eyebrow">Quick Access</p>
          <div className="favorites-list">
            {favoriteFolders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                className="favorite-chip"
                onClick={() => onSelectFolder(folder.id)}
              >
                <FolderClosed size={13} aria-hidden="true" />
                {folder.name}
              </button>
            ))}
            {favoriteCredentials.map((credential) => (
              <button
                key={credential.id}
                type="button"
                className="favorite-chip"
                onClick={() => onSelectFavoriteCredential(credential.id)}
              >
                <Lock size={13} aria-hidden="true" />
                {credential.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <ul className="folder-tree-list">{tree.map((node) => renderNode(node))}</ul>
    </div>
  );
};

export default FolderTree;
