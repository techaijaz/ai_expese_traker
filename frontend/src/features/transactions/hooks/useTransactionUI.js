import { useState } from 'react';

export default function useTransactionUI() {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const handleEdit = (transaction) => {
    setEditingTransaction(transaction);
    setIsEditOpen(true);
  };

  const handleDeleteClick = (transaction) => {
    setDeleting(transaction);
    setIsDeleteOpen(true);
  };

  return {
    isEditOpen,
    setIsEditOpen,
    isDeleteOpen,
    setIsDeleteOpen,
    editingTransaction,
    deleting,
    handleEdit,
    handleDeleteClick,
  };
}
