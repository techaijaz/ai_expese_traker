import { useState } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from '@/components/ui/card';
import { MoreVertical, CalendarDays, ChevronDown, ChevronUp } from 'lucide-react';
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
  const [showDetails, setShowDetails] = useState(false);

  const isCreditCard = account?.type === 'CREDIT_CARD';

  const getDaysLeftText = (targetDay) => {
    if (!targetDay) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0); // normalize today

    const currentDay = today.getDate();
    let targetDate = new Date(today.getFullYear(), today.getMonth(), targetDay);
    
    if (currentDay > targetDay) {
      targetDate = new Date(today.getFullYear(), today.getMonth() + 1, targetDay);
    }
    
    const diffTime = targetDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    return `In ${diffDays} days`;
  };

  const statementDaysLeft = isCreditCard ? getDaysLeftText(account.statementDay) : null;
  const dueDaysLeft = isCreditCard ? getDaysLeftText(account.dueDay) : null;

  return (
    <Card className="relative shadow-lg hover:shadow-xl transition-shadow duration-300 rounded-lg w-full bg-card text-on-surface border border-secondary-container flex flex-col overflow-hidden">
      <div className="p-4 flex items-center space-x-4 relative z-10 bg-card">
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
            <div className="flex justify-between items-end">
              <p className="text-2xl font-bold mt-2 text-on-surface">{amount}</p>
              
              {isCreditCard && (account.statementDay || account.dueDay) && (
                <button 
                  onClick={() => setShowDetails(!showDetails)}
                  className="text-xs flex items-center gap-1 font-semibold text-accent hover:text-accent/80 transition-colors bg-accent/10 px-2 py-1 rounded-md"
                >
                  Insights {showDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              )}
            </div>
          </CardDescription>
        </div>
      </div>

      {/* Interactive Slide Section for Credit Card */}
      {isCreditCard && (account.statementDay || account.dueDay) && (
        <div 
          className={`bg-secondary-container/30 px-4 overflow-hidden transition-all duration-300 ease-in-out ${showDetails ? 'max-h-32 py-3 border-t border-border/50' : 'max-h-0 py-0'}`}
        >
          <div className="flex justify-between items-center text-xs">
            {account.statementDay && (
              <div className="flex flex-col gap-1">
                <span className="text-on-surface-variant font-semibold flex items-center gap-1.5">
                  <CalendarDays size={12} className="text-blue-500" />
                  Statement Day
                </span>
                <span className="font-bold text-on-surface">
                  {account.statementDay}{['st','nd','rd'][((account.statementDay%10)-1)] || 'th'} <span className="text-blue-500 text-[10px] ml-1 bg-blue-500/10 px-1.5 py-0.5 rounded">{statementDaysLeft}</span>
                </span>
              </div>
            )}
            
            {account.dueDay && (
              <div className="flex flex-col gap-1 items-end">
                <span className="text-on-surface-variant font-semibold flex items-center gap-1.5">
                  <CalendarDays size={12} className="text-red" />
                  Due Day
                </span>
                <span className="font-bold text-on-surface flex items-center">
                  <span className="text-red text-[10px] mr-1.5 bg-red/10 px-1.5 py-0.5 rounded">{dueDaysLeft}</span>
                  {account.dueDay}{['st','nd','rd'][((account.dueDay%10)-1)] || 'th'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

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
