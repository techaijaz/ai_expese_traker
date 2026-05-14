 
import { useState } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from '@/components/ui/card';
import { MoreVertical } from 'lucide-react';
import AddAccounts from './AddAccounts';
import AccountOptDropdown from './AccountOptDropdown';

const AccountCard = ({
  icon,
  id,
  title,
  description,
  amount,
  accountNumber,
  iconBgColor = 'bg-green-100',
  iconTextColor = 'text-green-600',
  account,
}) => {
  const [open, setOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);

  return (
    <Card className="relative shadow-lg hover:shadow-xl transition-shadow duration-300 rounded-lg w-full p-4 bg-card text-on-surface border border-secondary-container">
      <div className="flex items-center space-x-4 relative">
        <div
          className={`p-3 rounded-full flex items-center justify-center ${iconBgColor} ${iconTextColor}`}
        >
          {icon}
        </div>
        <div className="flex-1">
          <CardHeader className="p-0 !flex !flex-row !justify-between">
            <div>
              <CardTitle className="text-lg font-semibold">{title}</CardTitle>
              <p className="text-xs font-bold text-on-surface-variant">
                {description}
              </p>
            </div>
            {/* Three dots icon */}
            <div className="relative">
              <MoreVertical
                className="cursor-pointer text-on-surface-variant hover:text-on-surface transition-colors"
                onClick={() => setOpen((prev) => !prev)}
              />
              <AccountOptDropdown
                open={open}
                id={id}
                onEdit={() => {
                  setIsEditOpen(true);
                  setOpen(false);
                }}
              />
            </div>
          </CardHeader>

          {/* Dropdown */}

          <CardDescription className="mt-4">
            {accountNumber && (
              <p className="text-[10px] text-outline font-black tracking-[0.2em] uppercase mb-2 flex items-center gap-1.5 opacity-80">
                <span
                  className="material-symbols-outlined text-[12px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  credit_card
                </span>
                **** {accountNumber}
              </p>
            )}
            <p className="text-2xl font-bold mt-2 text-on-surface">{amount}</p>
          </CardDescription>
        </div>
      </div>

      {/* Edit Account Modal */}
      {isEditOpen && (
        <AddAccounts
          editAccount={account}
          onEditClose={() => setIsEditOpen(false)}
        />
      )}
    </Card>
  );
};

export default AccountCard;
