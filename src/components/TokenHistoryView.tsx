import { useMemo, useState } from 'react';
import { Coins } from 'lucide-react';
import {
  formatDateTime,
  type PublicProfile,
  type TokenTransaction,
  type TransactionType,
} from '../types/studysnap';

interface TokenHistoryViewProps {
  profile: PublicProfile;
  transactions: TokenTransaction[];
}

const TX_FILTERS: { value: TransactionType | 'all'; label: string }[] = [
  { value: 'all', label: 'All Entries' },
  { value: 'checkin', label: 'Check-Ins' },
  { value: 'id_scan', label: 'ID Scans' },
  { value: 'quiz', label: 'Quizzes' },
  { value: 'upload', label: 'Uploads' },
  { value: 'bonus', label: 'Bonus' },
];

export function TokenHistoryView({ profile, transactions }: TokenHistoryViewProps) {
  const [filter, setFilter] = useState<TransactionType | 'all'>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return transactions;
    return transactions.filter((t) => t.type === filter);
  }, [transactions, filter]);

  const filteredTotal = useMemo(
    () => filtered.reduce((sum, tx) => sum + tx.amount, 0),
    [filtered],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">Token History</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Immutable ledger of every StudyToken earned across StudySnap.
          </p>
        </div>

        <div className="flex items-center gap-4 text-sm">
          <span className="text-slate-500 dark:text-slate-400">Current Balance:</span>
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-lg font-bold text-[#0B192C] dark:text-white">
            <Coins className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            {profile.studyTokens}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg overflow-x-auto">
          {TX_FILTERS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setFilter(tab.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.value
                  ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
          Showing {filtered.length} entries · Subtotal: +{filteredTotal} Tokens
        </p>
      </div>

      <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No transactions match this filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6">Description</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-6 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-6 text-slate-800 dark:text-slate-100">{tx.description}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {tx.type.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTime(tx.createdAt)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      +{tx.amount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
