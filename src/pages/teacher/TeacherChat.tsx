import React, { useState } from 'react';
import { User } from '@/lib/types';
import { ArrowLeft, MessageCircle, Phone, Send, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useSchoolData } from '@/lib/useSchoolData';
import { appendConversationMessage, ChatMessage, getConversation } from '@/lib/chatStore';

export function TeacherChat({ user }: { user: User }) {
  const { users } = useSchoolData();
  const students = users.filter(student => student.role === 'student' && (!user.advisoryClass || student.class === user.advisoryClass));
  const contacts = users.filter(parent => parent.role === 'parent' && students.some(student => student.parentIds?.includes(parent.id))).map(parent => ({
    id: parent.id,
    name: parent.name,
    phone: parent.phone,
    childrenNames: students.filter(student => student.parentIds?.includes(parent.id)).map(student => student.name),
    relation: students.filter(student => student.parentIds?.includes(parent.id)).map(student => `${student.name} (${student.class || 'ไม่ระบุห้อง'})`).join(', '),
    unread: 0
  }));
  const [activeContact, setActiveContact] = useState<(typeof contacts)[number] | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const filteredContacts = contacts.filter(contact =>
    `${contact.name} ${contact.relation}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !activeContact) return;
    const message: ChatMessage = { id: crypto.randomUUID(), text: input.trim(), sender: 'teacher', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
    appendConversationMessage(user.id, activeContact.id, message);
    setMessages(current => [...current, message]);
    setInput('');
  };

  return (
    <div className="flex h-[calc(100dvh-11rem)] min-h-100 min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:h-[calc(100dvh-8rem)] md:rounded-3xl">
      {/* Sidebar */}
      <div className={`${activeContact ? 'hidden' : 'flex'} w-full shrink-0 flex-col bg-slate-50/50 md:flex md:w-1/3 md:border-r md:border-slate-100`}>
        <div className="p-4 border-b border-slate-200">
          <h2 className="font-bold text-slate-800 text-lg mb-4 flex items-center gap-2">
            <MessageCircle className="text-emerald-500" /> แชทกับผู้ปกครอง
          </h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="ค้นหาชื่อนักเรียน / ผู้ปกครอง..." 
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-full text-sm outline-none focus:border-emerald-500"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {filteredContacts.map((contact) => (
            <button
              key={contact.id}
              onClick={() => { setActiveContact(contact); setMessages(getConversation(user.id, contact.id)); }}
              className={`w-full text-left p-4 flex items-center gap-3 border-b border-slate-100 transition-colors ${activeContact?.id === contact.id ? 'bg-emerald-50' : 'hover:bg-slate-100'}`}
            >
              <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center font-bold">
                {contact.name.charAt(0)}
              </div>
              <div className="flex-1 overflow-hidden">
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-slate-800 text-sm truncate">{contact.name}</h4>
                  {contact.unread > 0 && (
                    <span className="w-5 h-5 bg-rose-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                      {contact.unread}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 truncate">{contact.relation}</p>
              </div>
            </button>
          ))}
          {filteredContacts.length === 0 && <p className="p-5 text-center text-sm text-slate-500">ไม่พบรายชื่อที่ค้นหา</p>}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className={`${activeContact ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col`}>
        {activeContact ? (
          <>
        <div className="flex justify-between items-center p-4 border-b border-slate-100 bg-white">
          <div className="flex min-w-0 items-center gap-2 md:gap-3">
            <button type="button" aria-label="กลับไปรายชื่อผู้ปกครอง" onClick={() => setActiveContact(null)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 md:hidden">
              <ArrowLeft size={20} />
            </button>
            <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center font-bold">
              {activeContact.name.substring(4, 5)}
            </div>
            <div className="min-w-0">
              <h3 className="truncate font-bold text-slate-800">{activeContact.name}</h3>
              <p className="truncate text-xs text-slate-500">{activeContact.relation}</p>
            </div>
          </div>
          <Button variant="outline" aria-label="โทรหาผู้ปกครอง" className="shrink-0 rounded-full px-3 shadow-sm text-emerald-600 border-emerald-200 hover:bg-emerald-50 md:px-4">
            <Phone size={16} className="md:mr-2" /> <span className="hidden md:inline">โทรหาผู้ปกครอง</span>
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 p-6 bg-slate-50">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.sender === 'teacher' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[70%] rounded-2xl px-4 py-2 shadow-sm ${msg.sender === 'teacher' ? 'bg-emerald-600 text-white rounded-tr-none' : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none'}`}>
                <p className="text-sm md:text-base">{msg.text}</p>
                <p className={`text-[10px] mt-1 text-right ${msg.sender === 'teacher' ? 'text-emerald-200' : 'text-slate-400'}`}>{msg.time}</p>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleSend} className="flex gap-2 items-center p-4 bg-white border-t border-slate-100">
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="พิมพ์ข้อความถึงผู้ปกครอง..." 
            className="flex-1 bg-slate-100 border-transparent focus:bg-white focus:border-emerald-500 rounded-full px-4 py-2.5 outline-none transition-all text-sm"
          />
          <Button type="submit" className="rounded-full w-10 h-10 p-0 flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 text-white shadow-md">
            <Send size={16} />
          </Button>
        </form>
          </>
        ) : (
          <div className="hidden h-full flex-col items-center justify-center gap-3 text-center text-slate-500 md:flex">
            <MessageCircle size={36} className="text-slate-300" />
            <p className="font-semibold">เลือกรายชื่อผู้ปกครองเพื่อเปิดบทสนทนา</p>
          </div>
        )}
      </div>
    </div>
  );
}
