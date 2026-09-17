import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';

export default function FarmerBottomNav() {
  const location = useLocation();
  const path = location.pathname;
  const isReportFlow = path === '/report' || path === '/report-result';

  if (isReportFlow) {
    // 4-Tab Layout strictly matching designs/03_farmer_report_form.jpg & designs/04_farmer_result.jpg
    const reportNavItems = [
      {
        to: "/report",
        label: "Report",
        sub: "(नोंदवा)",
        active: true,
        icon: (
          <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
            <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
          </svg>
        )
      },
      {
        to: "/my-herd",
        label: "My Herd",
        sub: "(माझी जनावरे)",
        active: false,
        icon: (
          <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
            <path d="M19 8c-.6 0-1.1.2-1.5.5L16 7c0-.6-.3-1.1-.7-1.5L14 4h-4l-1.3 1.5C8.3 5.9 8 6.4 8 7l-1.5 1.5C6.1 8.2 5.6 8 5 8c-1.7 0-3 1.3-3 3v4c0 .6.4 1 1 1h1v4c0 .6.4 1 1 1h2c.6 0 1-.4 1-1v-4h6v4c0 .6.4 1 1 1h2c.6 0 1-.4 1-1v-4h1c.6 0 1-.4 1-1v-4c0-1.7-1.3-3-3-3z"/>
          </svg>
        )
      },
      {
        to: "/my-reports",
        label: "Past Reports",
        sub: "(मागील अहवाल)",
        active: false,
        icon: (
          <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
            <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/>
          </svg>
        )
      },
      {
        href: "tel:1962",
        label: "Help",
        sub: "(मदत)",
        active: false,
        icon: (
          <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 16h-2v-2h2v2zm1.07-7.75l-.9.92C12.45 11.9 12 12.5 12 14h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H7c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.04-.42 1.99-1.07 2.75z" />
          </svg>
        )
      }
    ];

    return (
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200 shadow-lg">
        <div className="max-w-md mx-auto grid grid-cols-4 h-16 items-center px-1">
          {reportNavItems.map((item, idx) => {
            const content = (
              <div className="flex flex-col items-center justify-center text-center">
                <div className={`${item.active ? 'text-[#15803D]' : 'text-slate-600'}`}>
                  {item.icon}
                </div>
                <span className={`text-[11px] font-bold leading-tight mt-0.5 ${item.active ? 'text-[#15803D]' : 'text-slate-800'}`}>
                  {item.label}
                </span>
                <span className={`text-[9px] leading-tight ${item.active ? 'text-[#15803D]' : 'text-slate-500'}`}>
                  {item.sub}
                </span>
              </div>
            );

            if (item.href) {
              return (
                <a key={idx} href={item.href} className="py-1 px-1 flex justify-center active:opacity-75">
                  {content}
                </a>
              );
            }

            return (
              <NavLink key={idx} to={item.to} className="py-1 px-1 flex justify-center active:opacity-75">
                {content}
              </NavLink>
            );
          })}
        </div>
      </nav>
    );
  }

  // 5-Tab Layout strictly matching designs/05_farmer_herd.jpg & designs/06_farmer_reports.jpg
  const herdReportsNavItems = [
    {
      to: "/",
      label: "Home",
      sub: "(मुख्य)",
      active: path === '/',
      icon: (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
          <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
        </svg>
      )
    },
    {
      to: "/my-herd",
      label: "My Herd",
      sub: "माझी जनावरे",
      active: path === '/my-herd',
      icon: (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
          <path d="M19 8c-.6 0-1.1.2-1.5.5L16 7c0-.6-.3-1.1-.7-1.5L14 4h-4l-1.3 1.5C8.3 5.9 8 6.4 8 7l-1.5 1.5C6.1 8.2 5.6 8 5 8c-1.7 0-3 1.3-3 3v4c0 .6.4 1 1 1h1v4c0 .6.4 1 1 1h2c.6 0 1-.4 1-1v-4h6v4c0 .6.4 1 1 1h2c.6 0 1-.4 1-1v-4h1c.6 0 1-.4 1-1v-4c0-1.7-1.3-3-3-3z"/>
        </svg>
      )
    },
    {
      to: "/report",
      label: "Report",
      sub: "(नोंदवा)",
      active: path === '/report',
      icon: (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
          <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/>
        </svg>
      )
    },
    {
      to: "/my-reports",
      label: "Past Reports",
      sub: "(मागील अहवाल)",
      active: path === '/my-reports',
      icon: (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
          <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
        </svg>
      )
    },
    {
      href: "tel:1962",
      label: "Help 1962",
      sub: "(मदत)",
      active: false,
      icon: (
        <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 16h-2v-2h2v2zm1.07-7.75l-.9.92C12.45 11.9 12 12.5 12 14h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H7c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.04-.42 1.99-1.07 2.75z" />
        </svg>
      )
    }
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200 shadow-lg">
      <div className="max-w-md mx-auto grid grid-cols-5 h-16 items-center px-1">
        {herdReportsNavItems.map((item, idx) => {
          const content = (
            <div className="flex flex-col items-center justify-center text-center">
              <div className={`${item.active ? 'text-[#15803D]' : 'text-slate-600'}`}>
                {item.icon}
              </div>
              <span className={`text-[10px] font-bold leading-tight mt-0.5 ${item.active ? 'text-[#15803D]' : 'text-slate-800'}`}>
                {item.label}
              </span>
              <span className={`text-[8px] leading-tight ${item.active ? 'text-[#15803D]' : 'text-slate-500'}`}>
                {item.sub}
              </span>
            </div>
          );

          if (item.href) {
            return (
              <a key={idx} href={item.href} className="py-1 px-0.5 flex justify-center active:opacity-75">
                {content}
              </a>
            );
          }

          return (
            <NavLink key={idx} to={item.to} className="py-1 px-0.5 flex justify-center active:opacity-75">
              {content}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
