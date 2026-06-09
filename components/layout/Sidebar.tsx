import Link from "next/link";
import { LayoutDashboard, FileText, Briefcase, PlayCircle, Settings, BarChart2 } from "lucide-react";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Resumes", href: "/resumes", icon: FileText },
  { name: "Job Descriptions", href: "/job-descriptions", icon: Briefcase },
  { name: "Interviews", href: "/interviews", icon: PlayCircle },
  { name: "Analytics", href: "/analytics", icon: BarChart2 },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar() {
  return (
    <div className="flex h-full w-64 flex-col bg-black text-white border-r border-white/5">
      <div className="flex h-16 items-center px-6 border-b border-white/5">
        <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
          Interviewer Pro
        </span>
      </div>
      <div className="flex-1 overflow-y-auto py-4">
        <nav className="space-y-1 px-3">
          {navigation.map((item) => {
            return (
              <Link
                key={item.name}
                href={item.href}
                className="group flex items-center rounded-md px-3 py-2 text-sm font-medium text-gray-400 hover:bg-white/5 hover:text-white transition-all"
              >
                <item.icon
                  className="mr-3 h-5 w-5 flex-shrink-0 text-gray-500 group-hover:text-indigo-400 transition-colors"
                  aria-hidden="true"
                />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
