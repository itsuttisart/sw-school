import React, { useEffect, useState } from 'react';
import { User } from '@/lib/types';
import { MessageCircle, Phone, Send, Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useSchoolData } from '@/lib/useSchoolData';
import { appendConversationMessage, ChatMessage, getConversation } from '@/lib/chatStore';

export function ParentChat({ user }: { user: User }) {
  const { users } = useSchoolData();
  const children = users.filter(student => student.role === 'student' && student.parentIds?.includes(user.id));
  const [selectedStudentId, setSelectedStudentId] = useState(children[0]?.id || '');
  const student = children.find(child => child.id === selectedStudentId) || children[0];
  const teacher = users.find(candidate => candidate.role === 'teacher' && candidate.advisoryClass === student?.class) || users.find(candidate => candidate.role === 'teacher');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');

  useEffect(() => {
    setMessages(teacher && student ? getConversation(teacher.id, user.id) : []);
  }, [teacher?.id, student?.id, user.id]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    if (!teacher || !student) return;
    const message: ChatMessage = { id: crypto.randomUUID(), text: input.trim(), sender: 'parent', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
    appendConversationMessage(teacher.id, user.id, message);
    setMessages(current => [...current, message]);
    setInput('');
  };

  return (
    <div className="bg-white rounded-3xl p-4 md:p-6 shadow-sm border border-slate-200 h-[calc(100vh-8rem)] flex flex-col">
      <div className="flex justify-between items-center pb-4 border-b border-slate-100 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold text-lg">
            {teacher?.name.charAt(0) || 'ครู'}
          </div>
          <div>
            <h3 className="font-bold text-slate-800">{teacher?.name || 'ยังไม่มีครูที่ปรึกษา'}</h3>
            <p className="text-sm text-slate-500">ครูที่ปรึกษา {student?.class || ''}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-full shadow-sm text-blue-600 border-blue-200 hover:bg-blue-50">
            <Phone size={18} className="mr-2" /> โทรหาครู
          </Button>
          <Button variant="ghost" size="icon" className="rounded-full text-slate-400">
            <Info size={20} />
          </Button>
        </div>
      </div>

      {children.length > 1 && <label className="mb-3 text-sm font-semibold text-slate-600">สนทนาเกี่ยวกับ<select value={selectedStudentId} onChange={event => setSelectedStudentId(event.target.value)} className="ml-2 rounded-lg border border-slate-200 bg-white px-2 py-1">{children.map(child => <option key={child.id} value={child.id}>{child.name}</option>)}</select></label>}

      <div className="flex-1 overflow-y-auto space-y-4 p-2 bg-slate-50 rounded-2xl mb-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.sender === 'parent' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-2xl px-4 py-2 shadow-sm ${msg.sender === 'parent' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white border border-slate-200 text-slate-800 rounded-tl-none'}`}>
              <p>{msg.text}</p>
              <p className={`text-[10px] mt-1 text-right ${msg.sender === 'parent' ? 'text-blue-200' : 'text-slate-400'}`}>{msg.time}</p>
            </div>
          </div>
        ))}
        {messages.length === 0 && <p className="m-auto p-8 text-center text-sm text-slate-500">ยังไม่มีข้อความในบทสนทนานี้</p>}
      </div>

      <form onSubmit={handleSend} className="flex gap-2 items-center">
        <input 
          type="text" 
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="พิมพ์ข้อความ..." 
          className="flex-1 bg-slate-100 border-transparent focus:bg-white focus:border-blue-500 rounded-full px-4 py-3 outline-none transition-all"
        />
        <Button type="submit" className="rounded-full w-12 h-12 p-0 flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white shadow-md">
          <Send size={18} />
        </Button>
      </form>
    </div>
  );
}
