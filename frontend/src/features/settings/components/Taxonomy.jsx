import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import api from '@/utils/httpMethods';
import { removeCategory } from '@/features/categories/state/categorySlice';
import AddCategoryPopup from '@/features/categories/components/AddCategoryPopup';
import { Button } from '@/components/ui/button';
import CategoryIcon from '@/features/categories/components/CategoryIcon';
import { SettingsCard, PagedList } from './SettingsParts';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const TABS = [['EXPENSE', 'Expense'], ['INCOME', 'Income'], ['TRANSFER', 'Transfer']];

export default function Taxonomy({ className }) {
  const dispatch = useDispatch();
  const { categories: groupedCategories } = useSelector((s) => s.category);
  const [tab, setTab] = useState('EXPENSE');
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [deleteCatModal, setDeleteCatModal] = useState(null);
  const [deletingCat, setDeletingCat] = useState(false);

  const handleDeleteCategory = async () => {
    if (!deleteCatModal) return;
    setDeletingCat(true);
    try {
      await api.delete(`/categories/${deleteCatModal.id}`);
      dispatch(
        removeCategory({ id: deleteCatModal.id, type: deleteCatModal.type }),
      );
      toast.success('Category deleted');
      setDeleteCatModal(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete category');
    } finally {
      setDeletingCat(false);
    }
  };

  const handleAddCategory = () => {
    setEditingCategory(null);
    setIsCategoryModalOpen(true);
  };

  // Transfer categories are rare: that tab appears only when there are some
  const tabs = TABS.filter(([key]) => key !== 'TRANSFER' || groupedCategories?.TRANSFER?.length);

  return (
    <SettingsCard
      title="Categories"
      className={className}
      action={
        <Button size="sm" onClick={handleAddCategory}>
          <Plus className="h-4 w-4" />
          Add category
        </Button>
      }
    >
      <PagedList
        items={groupedCategories?.[tab] || []}
        tabs={tabs}
        tab={tab}
        onTab={setTab}
        searchLabel="Search categories"
        emptyText="No categories yet."
        mark={(cat) => (cat.icon ? <CategoryIcon name={cat.icon} /> : cat.name.charAt(0).toUpperCase())}
        onEdit={(cat) => {
          setEditingCategory(cat);
          setIsCategoryModalOpen(true);
        }}
        onDelete={setDeleteCatModal}
      />

      <AddCategoryPopup
        open={isCategoryModalOpen}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setEditingCategory(null);
        }}
        editCategory={editingCategory}
        onSave={() => {
          setIsCategoryModalOpen(false);
          setEditingCategory(null);
        }}
      />

      {!!deleteCatModal && (
        <Dialog
          open={!!deleteCatModal}
          onOpenChange={(open) => {
            if (!open) {
              setDeleteCatModal(null);
            }
          }}
        >
          <DialogContent className="max-w-[400px] p-6 bg-[var(--bg2)] border-[var(--border)] rounded-3xl shadow-2xl z-[1002]">
            <DialogHeader className="mb-4">
              <DialogTitle className="text-xl font-bold text-[var(--text)]">Confirm Delete</DialogTitle>
              <DialogDescription className="text-sm text-[var(--text3)] mt-2">
                Deleting{' '}
                <span className="text-text font-bold">
                  &quot;{deleteCatModal?.name}&quot;
                </span>{' '}
                will result in its transactions being orphaned or reassigned to
                &quot;General&quot;. This cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <div className="flex gap-3 justify-end mt-4">
              <Button
                variant="outline"
                onClick={() => setDeleteCatModal(null)}
                className="rounded-xl bg-[var(--bg3)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--bg4)] hover:text-[var(--text)]"
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeleteCategory}
                disabled={deletingCat}
                className="rounded-xl"
              >
                {deletingCat ? 'Deleting...' : 'Delete'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </SettingsCard>
  );
}
