"use client";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Info } from "lucide-react";
import { Popover } from "radix-ui";
import { Switch, type SettingCard } from "./ui-kit";

export function AutomationHint({label, children}:{label:string;children:ReactNode}) {
  const [open,setOpen]=useState(false);
  return <Popover.Root open={open} onOpenChange={setOpen}>
    <Popover.Trigger asChild>
      <button type="button" aria-label={"Sobre "+label}
        className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-blue-50 hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500"
        onPointerEnter={e=>{if(e.pointerType==="mouse")setOpen(true)}}
        onPointerLeave={e=>{if(e.pointerType==="mouse")setOpen(false)}}
        onFocus={e=>{if(e.currentTarget.matches(":focus-visible"))setOpen(true)}}
        onBlur={()=>setOpen(false)}>
        <Info size={16} aria-hidden="true"/>
      </button>
    </Popover.Trigger>
    <Popover.Portal><Popover.Content aria-label={label} side="top" sideOffset={5} collisionPadding={12}
      onOpenAutoFocus={e=>e.preventDefault()} onCloseAutoFocus={e=>e.preventDefault()}
      className="z-[150] max-h-[60dvh] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-xl bg-slate-900 px-4 py-3 text-[13px] leading-5 text-white shadow-xl">
      {children}
    </Popover.Content></Popover.Portal>
  </Popover.Root>;
}

export function AutomationSetting({icon:Icon, title, description, checked, onChange, disabled, badge, children}:ComponentProps<typeof SettingCard>) {
  return <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-100 px-3 py-2.5 last:border-b-0 sm:px-4">
    <div className="flex min-w-0 flex-wrap items-center gap-1 text-sm font-medium text-slate-800">
      {Icon && <Icon size={16} className="mr-1 shrink-0 text-blue-600" aria-hidden="true"/>}
      {title}
      {description && <AutomationHint label={title}>{description}</AutomationHint>}
      {badge}
    </div>
    {typeof checked==="boolean" && onChange && <Switch label={title} checked={checked} onChange={onChange} disabled={disabled}/>}
    {children && <div className="min-w-0 max-w-full text-sm">{children}</div>}
  </div>;
}
