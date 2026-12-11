import React, { useState } from 'react';
import { Search, Filter, Activity, ChevronDown, ChevronUp, FilterX } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DateRangePicker } from '@/components/common/DateRangePicker';

export default function TransactionFilters({
  search,
  setSearch,
  dateRange,
  setDateRange,
  type,
  setType,
  account,
  setAccount,
  category,
  setCategory,
  party,
  setParty,
  accounts,
  categoriesList,
  parties,
  resetFilters,
  setPage,
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <Card className="border-slate-900/10 dark:border-slate-800 shadow-2xl overflow-hidden bg-card/60 backdrop-blur-xl transition-all duration-500 hover:shadow-primary/5">
      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Search */}
        <div className="flex flex-col gap-2">
          <label className="text-[9px] text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] font-black ml-1 flex items-center gap-2">
            <span className="w-1 h-1 rounded-full bg-primary" />
            Search
          </label>
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-primary transition-all duration-300" />
            <Input
              className="pl-10 h-11 bg-white dark:bg-slate-950 border-slate-900/30 dark:border-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all font-bold text-sm rounded-xl shadow-sm"
              placeholder="Filter by title, amount…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Date Range */}
        <div className="flex flex-col gap-2">
          <label className="text-[9px] text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] font-black ml-1 flex items-center gap-2">
            <span className="w-1 h-1 rounded-full bg-primary" />
            Dates
          </label>
          <DateRangePicker 
            value={dateRange} 
            onChange={setDateRange} 
            className="h-11 bg-white dark:bg-slate-950 border-slate-900/30 dark:border-slate-800 rounded-xl shadow-sm font-bold"
          />
        </div>

        {/* Flow Type */}
        <div className="flex flex-col gap-2">
          <label className="text-[9px] text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] font-black ml-1 flex items-center gap-2">
            <span className="w-1 h-1 rounded-full bg-primary" />
            Type
          </label>
          <Select
            value={type}
            onValueChange={(val) => {
              setType(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-11 bg-white dark:bg-slate-950 border-slate-900/30 dark:border-slate-800 focus:border-primary rounded-xl font-bold shadow-sm">
              <div className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-primary" />
                <SelectValue placeholder="All types" />
              </div>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-slate-900/20 shadow-xl">
              <SelectItem value="all" className="font-bold uppercase text-[10px] tracking-wider">All types</SelectItem>
              <SelectItem value="expense" className="font-bold uppercase text-[10px] tracking-wider text-rose-600">↑ Expense</SelectItem>
              <SelectItem value="income" className="font-bold uppercase text-[10px] tracking-wider text-emerald-600">↓ Income</SelectItem>
              <SelectItem value="transfer" className="font-bold uppercase text-[10px] tracking-wider text-sky-600">⇄ Transfer</SelectItem>
              <SelectItem value="debt" className="font-bold uppercase text-[10px] tracking-wider text-orange-600">↓ Debt</SelectItem>
              <SelectItem value="repayment" className="font-bold uppercase text-[10px] tracking-wider text-emerald-600">↺ Repayment</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Account */}
        <div className="flex flex-col gap-2">
          <label className="text-[9px] text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] font-black ml-1 flex items-center gap-2">
            <span className="w-1 h-1 rounded-full bg-primary" />
            Account
          </label>
          <Select
            value={account}
            onValueChange={(val) => {
              setAccount(val);
              setPage(1);
            }}
          >
            <SelectTrigger className="h-11 bg-white dark:bg-slate-950 border-slate-900/30 dark:border-slate-800 focus:border-primary rounded-xl font-bold shadow-sm">
              <div className="flex items-center gap-2">
                <Activity className="w-3.5 h-3.5 text-primary" />
                <SelectValue placeholder="All Sources" />
              </div>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-slate-900/20 shadow-xl">
              <SelectItem value="all" className="font-bold uppercase text-[10px] tracking-wider">All Accounts</SelectItem>
              {accounts.filter(a => !a.isDeleted).map((a) => {
                const aId = a.publicId || a.id;
                return (
                <SelectItem key={aId} value={aId} className="font-bold text-sm">
                  {a.name}
                </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Secondary Filters Header */}
      <div className="px-6 py-3 border-t border-slate-900/10 dark:border-slate-800/50 bg-slate-900/[0.03] dark:bg-slate-100/[0.02] flex items-center justify-between">
        <div className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-400 dark:text-slate-500 flex items-center gap-3">
          <div className="w-8 h-[1px] bg-slate-900/10 dark:bg-slate-100/10" />
          Advanced Analysis
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="h-7 px-3 gap-2 transition-all duration-300 active:scale-95 group rounded-full hover:bg-primary/5 text-primary"
        >
          <span className="text-[9px] font-black uppercase tracking-wider">
            {showAdvanced ? 'Hide Filters' : 'Show Filters'}
          </span>
          {showAdvanced ? (
            <ChevronUp className="w-3 h-3" />
          ) : (
            <ChevronDown className="w-3 h-3" />
          )}
        </Button>
      </div>

      {showAdvanced && (
        <div className="px-5 pb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-end bg-slate-900/[0.03] dark:bg-slate-100/[0.02] animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex flex-col gap-2">
            <label className="text-[9px] text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] font-black ml-1 flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-primary" />
              Category Taxonomy
            </label>
            <Select
              value={category}
              onValueChange={(val) => {
                setCategory(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-11 bg-white dark:bg-slate-950 border-slate-900/30 dark:border-slate-800 rounded-xl font-bold shadow-sm">
                <SelectValue placeholder="Select Category" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-900/20 shadow-xl">
                <SelectItem value="all" className="font-bold uppercase text-[10px] tracking-wider">All Categories</SelectItem>
                {categoriesList.map((c) => {
                  const cId = c.publicId || c.id;
                  return (
                  <SelectItem key={cId} value={cId}>
                    <span className="flex items-center gap-3">
                      <span className="text-lg bg-slate-100 dark:bg-slate-800 w-8 h-8 flex items-center justify-center rounded-lg shadow-sm border border-slate-900/5">{c.icon}</span>
                      <span className="font-bold text-sm">{c.name}</span>
                    </span>
                  </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[9px] text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em] font-black ml-1 flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-primary" />
              Counterparty
            </label>
            <Select
              value={party}
              onValueChange={(val) => {
                setParty(val);
                setPage(1);
              }}
            >
              <SelectTrigger className="h-11 bg-white dark:bg-slate-950 border-slate-900/30 dark:border-slate-800 rounded-xl font-bold shadow-sm">
                <SelectValue placeholder="Select Party" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-slate-900/20 shadow-xl">
                <SelectItem value="all" className="font-bold uppercase text-[10px] tracking-wider">All Parties</SelectItem>
                {parties.map((p) => {
                  const pId = p.publicId || p.id;
                  return (
                  <SelectItem key={pId} value={pId} className="font-bold text-sm">
                    {p.name}
                  </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Button
              variant="outline"
              className="h-11 border-slate-200 dark:border-slate-800 hover:bg-rose-500 hover:text-white hover:border-rose-500 transition-all duration-300 flex items-center gap-2 group font-black uppercase text-[10px] tracking-[0.2em] rounded-xl shadow-sm bg-white dark:bg-slate-950 px-6 active:scale-95 w-full"
              onClick={resetFilters}
            >
              <FilterX className="w-3.5 h-3.5 text-rose-500 group-hover:text-white transition-colors" />
              <span>Clear Filters</span>
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
