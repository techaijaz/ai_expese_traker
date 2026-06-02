import { useState } from 'react';

export default function useTransactionUI() {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const handleEdit = (transaction) => {
    setEditingTransaction(transaction);
    setIsEditOpen(true);
  };

  const handleNew = () => {
    setEditingTransaction(null);
    setIsEditOpen(true);
  };

  const handleDeleteClick = (id) => {
    setDeletingId(id);
    setIsDeleteOpen(true);
  };

  return {
    isEditOpen,
    setIsEditOpen,
    isDeleteOpen,
    setIsDeleteOpen,
    editingTransaction,
    deletingId,
    handleEdit,
    handleNew,
    handleDeleteClick,
  };
}
