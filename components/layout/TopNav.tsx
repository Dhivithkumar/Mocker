import { Bell, User } from "lucide-react";

export function TopNav() {
  return (
    <div className="flex h-16 items-center justify-between border-b border-white/5 bg-black/50 backdrop-blur-xl px-6 shadow-sm">
      <div className="flex flex-1">
        {/* Search or breadcrumbs could go here */}
      </div>
      <div className="flex items-center gap-4">
        <button className="rounded-full p-2 text-gray-400 hover:bg-white/5 hover:text-white transition-colors">
          <Bell className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 rounded-full bg-white/5 py-1 pl-1 pr-3 border border-white/10 hover:border-white/20 transition-colors">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500 text-white">
            <User className="h-4 w-4" />
          </div>
          <span className="text-sm font-medium text-gray-200">Demo User</span>
        </div>
      </div>
    </div>
  );
}
