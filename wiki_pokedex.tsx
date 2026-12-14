import React, { useState, useEffect, useMemo } from 'react';
import { Search, Book, Edit3, Plus, ArrowLeft, Image as ImageIcon, Trash2, Save, X } from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, addDoc, updateDoc, onSnapshot, doc, deleteDoc } from 'firebase/firestore';

// --- Firebase Initialization ---
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : { 
  apiKey: "mock", projectId: "mock" 
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'wiki-pokedex-app';

export default function App() {
  const [user, setUser] = useState(null);
  const [entries, setEntries] = useState([]);
  const [view, setView] = useState('home'); // 'home', 'detail', 'edit'
  const [currentEntry, setCurrentEntry] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // --- Auth & Data Fetching ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Auth Error:", err);
      }
    };
    initAuth();
    
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    const entriesRef = collection(db, 'artifacts', appId, 'public', 'data', 'wiki_entries');
    
    const unsubscribe = onSnapshot(entriesRef, 
      (snapshot) => {
        const fetched = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        // Sort newest first
        fetched.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        setEntries(fetched);
      },
      (error) => console.error("Firestore Error:", error)
    );

    return () => unsubscribe();
  }, [user]);

  // --- Navigation & Handlers ---
  const goHome = () => {
    setView('home');
    setCurrentEntry(null);
  };

  const goDetail = (entry) => {
    setCurrentEntry(entry);
    setView('detail');
  };

  const goEdit = (entry = null) => {
    setCurrentEntry(entry);
    setView('edit');
  };

  const deleteEntry = async (id) => {
    if (!user) return;
    if (window.confirm("정말로 이 문서를 삭제하시겠습니까?")) {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'wiki_entries', id));
        goHome();
      } catch (err) {
        console.error("Delete Error:", err);
      }
    }
  };

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50 text-teal-700">로딩중...</div>;
  }

  return (
    <div className="min-h-screen bg-white font-sans text-gray-800">
      {/* Header */}
      <header className="bg-[#008275] text-white sticky top-0 z-20 shadow-md">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={goHome}>
            <Book size={24} />
            <h1 className="text-xl font-bold tracking-tight">개인 위키 도감</h1>
          </div>
          {view === 'home' && (
            <button 
              onClick={() => goEdit()} 
              className="bg-white text-[#008275] p-1.5 rounded-full hover:bg-teal-50 transition-colors shadow"
            >
              <Plus size={20} strokeWidth={3} />
            </button>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto">
        {view === 'home' && <HomeView entries={entries} searchQuery={searchQuery} setSearchQuery={setSearchQuery} onSelect={goDetail} />}
        {view === 'detail' && currentEntry && <DetailView entry={currentEntry} onEdit={() => goEdit(currentEntry)} onBack={goHome} onDelete={() => deleteEntry(currentEntry.id)} />}
        {view === 'edit' && <EditView entry={currentEntry} onSave={goDetail} onCancel={currentEntry ? () => goDetail(currentEntry) : goHome} user={user} db={db} appId={appId} />}
      </main>
    </div>
  );
}

// ==========================================
// HOME VIEW (POKEDEX STYLE GRID)
// ==========================================
function HomeView({ entries, searchQuery, setSearchQuery, onSelect }) {
  const filteredEntries = entries.filter(e => 
    e.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (e.category && e.category.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="p-4 bg-gray-50 min-h-[calc(100vh-3.5rem)]">
      {/* Search Bar */}
      <div className="relative mb-6">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search size={18} className="text-gray-400" />
        </div>
        <input
          type="text"
          placeholder="문서 제목, 카테고리 검색..."
          className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#008275] focus:border-transparent shadow-sm bg-white"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {filteredEntries.map(entry => (
          <div 
            key={entry.id} 
            onClick={() => onSelect(entry)}
            className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden cursor-pointer hover:shadow-md transition-shadow flex flex-col active:scale-95 transform transition-transform duration-150"
          >
            {/* Image Thumbnail */}
            <div className="aspect-square bg-gray-100 flex items-center justify-center border-b border-gray-100 overflow-hidden">
              {entry.imageUrl ? (
                <img src={entry.imageUrl} alt={entry.title} className="w-full h-full object-cover" loading="lazy" />
              ) : (
                <ImageIcon size={40} className="text-gray-300" />
              )}
            </div>
            {/* Info */}
            <div className="p-3 flex-1 flex flex-col">
              <span className="text-[10px] font-bold text-[#008275] bg-teal-50 px-2 py-0.5 rounded inline-block w-max mb-1">
                {entry.category || '미분류'}
              </span>
              <h3 className="font-bold text-gray-800 text-sm line-clamp-2 leading-snug">{entry.title}</h3>
            </div>
          </div>
        ))}
      </div>
      
      {filteredEntries.length === 0 && (
        <div className="text-center py-20 text-gray-500">
          <Book size={48} className="mx-auto mb-4 text-gray-300" />
          <p>검색 결과가 없거나 등록된 문서가 없습니다.</p>
        </div>
      )}
    </div>
  );
}

// ==========================================
// DETAIL VIEW (NAMUWIKI STYLE)
// ==========================================
function DetailView({ entry, onEdit, onBack, onDelete }) {
  // Parse content for ToC (Table of Contents)
  // We look for '== Heading =='
  const parsedWiki = useMemo(() => {
    const lines = (entry.content || '').split('\n');
    const toc = [];
    const elements = [];
    let tocIndex = 1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const match = line.match(/^==\s*(.+?)\s*==$/);
      if (match) {
        const title = match[1];
        const id = `heading-${tocIndex}`;
        toc.push({ id, title, index: tocIndex });
        
        elements.push(
          <div key={`h-${i}`} id={id} className="mt-8 mb-3 border-b border-gray-300 pb-1">
            <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
              <span className="text-[#008275] text-lg font-normal">{tocIndex}.</span> {title}
            </h2>
          </div>
        );
        tocIndex++;
      } else if (line.trim() === '') {
        elements.push(<br key={`br-${i}`} />);
      } else {
        elements.push(<p key={`p-${i}`} className="mb-1 leading-relaxed text-[15px]">{line}</p>);
      }
    }
    return { toc, elements };
  }, [entry.content]);

  return (
    <div className="p-4 md:p-6 bg-white min-h-[calc(100vh-3.5rem)]">
      {/* Top Actions */}
      <div className="flex items-center justify-between mb-4 pb-2 border-b-2 border-gray-800">
        <button onClick={onBack} className="flex items-center text-gray-600 hover:text-gray-900 font-medium">
          <ArrowLeft size={18} className="mr-1" /> 이전
        </button>
        <div className="flex items-center gap-3">
          <button onClick={onEdit} className="text-[#008275] flex items-center gap-1 text-sm font-bold hover:underline">
            <Edit3 size={16} /> 편집
          </button>
          <button onClick={onDelete} className="text-red-500 flex items-center gap-1 text-sm font-bold hover:underline">
            <Trash2 size={16} /> 삭제
          </button>
        </div>
      </div>

      {/* Document Title */}
      <h1 className="text-3xl font-extrabold text-gray-900 mb-6">{entry.title}</h1>

      <div className="flex flex-col md:flex-row-reverse gap-6 items-start">
        
        {/* INFOBOX (Right side on desktop, top on mobile) */}
        <div className="w-full md:w-[320px] shrink-0">
          <div className="border border-[#cccccc] bg-white rounded-sm overflow-hidden">
            <div className="bg-[#008275] text-white text-center py-2 font-bold border-b border-[#cccccc]">
              {entry.title}
            </div>
            
            {entry.imageUrl && (
              <div className="border-b border-[#cccccc] bg-white p-2 flex justify-center">
                <img src={entry.imageUrl} alt={entry.title} className="max-w-full max-h-[250px] object-contain" />
              </div>
            )}
            
            <table className="w-full text-sm">
              <tbody>
                {entry.attributes && entry.attributes.map((attr, idx) => (
                  <tr key={idx} className="border-b border-[#cccccc] last:border-b-0">
                    <th className="bg-[#f5f5f5] text-left p-2 w-1/3 border-r border-[#cccccc] font-semibold text-gray-700 align-top">
                      {attr.key}
                    </th>
                    <td className="p-2 bg-white text-gray-800 whitespace-pre-wrap break-all">
                      {attr.value}
                    </td>
                  </tr>
                ))}
                {(!entry.attributes || entry.attributes.length === 0) && (
                  <tr><td className="p-4 text-center text-gray-400">속성 정보가 없습니다.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 w-full min-w-0">
          
          {/* Table of Contents */}
          {parsedWiki.toc.length > 0 && (
            <div className="border border-[#cccccc] bg-[#f8f9fa] p-4 inline-block mb-6 min-w-[250px] rounded-sm">
              <div className="font-bold text-lg border-b border-gray-300 pb-2 mb-3">목차</div>
              <ul className="space-y-1.5 text-sm">
                {parsedWiki.toc.map(item => (
                  <li key={item.id}>
                    <a href={`#${item.id}`} className="text-[#0275d8] hover:underline flex gap-2">
                      <span className="text-[#008275]">{item.index}.</span> {item.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Wiki Content */}
          <div className="wiki-content">
            {parsedWiki.elements.length > 0 ? parsedWiki.elements : (
              <p className="text-gray-500 italic">내용이 없습니다. 편집을 눌러 내용을 추가해보세요.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// EDIT VIEW (FORM)
// ==========================================
function EditView({ entry, onSave, onCancel, user, db, appId }) {
  const [formData, setFormData] = useState({
    title: entry?.title || '',
    category: entry?.category || '',
    imageUrl: entry?.imageUrl || '',
    content: entry?.content || '== 개요 ==\n여기에 내용을 입력하세요.\n\n== 특징 ==\n특징을 입력하세요.',
    attributes: entry?.attributes || [{ key: '분류', value: '' }]
  });
  const [isSaving, setIsSaving] = useState(false);

  const handleAttrChange = (index, field, value) => {
    const newAttrs = [...formData.attributes];
    newAttrs[index][field] = value;
    setFormData({ ...formData, attributes: newAttrs });
  };

  const addAttr = () => {
    setFormData({ ...formData, attributes: [...formData.attributes, { key: '', value: '' }] });
  };

  const removeAttr = (index) => {
    const newAttrs = formData.attributes.filter((_, i) => i !== index);
    setFormData({ ...formData, attributes: newAttrs });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) return alert("제목을 입력해주세요.");
    
    setIsSaving(true);
    try {
      const collectionRef = collection(db, 'artifacts', appId, 'public', 'data', 'wiki_entries');
      const payload = {
        ...formData,
        attributes: formData.attributes.filter(a => a.key.trim() || a.value.trim()), // remove totally empty rows
        updatedAt: Date.now(),
        userId: user.uid
      };

      if (entry?.id) {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'wiki_entries', entry.id), payload);
        onSave({ ...payload, id: entry.id });
      } else {
        const docRef = await addDoc(collectionRef, payload);
        onSave({ ...payload, id: docRef.id });
      }
    } catch (err) {
      console.error("Save Error:", err);
      alert("저장 중 오류가 발생했습니다.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-4 md:p-6 bg-gray-50 min-h-screen">
      <div className="max-w-3xl mx-auto bg-white border border-gray-300 shadow-sm rounded-md">
        <div className="bg-[#f8f9fa] border-b border-gray-300 p-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-800">{entry ? '문서 편집' : '새 문서 만들기'}</h2>
          <button type="button" onClick={onCancel} className="text-gray-500 hover:text-gray-700">
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 md:p-6 space-y-6">
          
          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">문서 제목 <span className="text-red-500">*</span></label>
              <input 
                type="text" required
                className="w-full p-2 border border-gray-300 rounded focus:border-[#008275] focus:ring-1 focus:ring-[#008275] outline-none"
                value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})}
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">카테고리 (분류)</label>
              <input 
                type="text" placeholder="예: 게임, 동물, 영화..."
                className="w-full p-2 border border-gray-300 rounded focus:border-[#008275] focus:ring-1 focus:ring-[#008275] outline-none"
                value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">대표 이미지 URL</label>
            <input 
              type="url" placeholder="https://..."
              className="w-full p-2 border border-gray-300 rounded focus:border-[#008275] outline-none"
              value={formData.imageUrl} onChange={e => setFormData({...formData, imageUrl: e.target.value})}
            />
          </div>

          {/* Infobox Attributes */}
          <div className="border border-gray-200 rounded p-4 bg-gray-50">
            <div className="flex justify-between items-center mb-3">
              <label className="block text-sm font-bold text-gray-700">정보 상자 (Infobox) 속성</label>
              <button type="button" onClick={addAttr} className="text-xs bg-gray-200 hover:bg-gray-300 px-2 py-1 rounded font-semibold text-gray-700">
                + 속성 추가
              </button>
            </div>
            <div className="space-y-2">
              {formData.attributes.map((attr, idx) => (
                <div key={idx} className="flex gap-2 items-start">
                  <input 
                    type="text" placeholder="항목 (예: 출시일)"
                    className="w-1/3 p-2 border border-gray-300 rounded text-sm outline-none focus:border-[#008275]"
                    value={attr.key} onChange={e => handleAttrChange(idx, 'key', e.target.value)}
                  />
                  <input 
                    type="text" placeholder="값"
                    className="flex-1 p-2 border border-gray-300 rounded text-sm outline-none focus:border-[#008275]"
                    value={attr.value} onChange={e => handleAttrChange(idx, 'value', e.target.value)}
                  />
                  <button type="button" onClick={() => removeAttr(idx)} className="p-2 text-gray-400 hover:text-red-500">
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
              {formData.attributes.length === 0 && <div className="text-sm text-gray-500">추가된 속성이 없습니다.</div>}
            </div>
          </div>

          {/* Content Editor */}
          <div>
            <div className="flex justify-between items-end mb-1">
              <label className="block text-sm font-bold text-gray-700">본문 내용</label>
              <span className="text-xs text-gray-500">`== 제목 ==` 형식으로 입력하면 목차가 자동 생성됩니다.</span>
            </div>
            <textarea 
              className="w-full h-80 p-3 border border-gray-300 rounded focus:border-[#008275] focus:ring-1 focus:ring-[#008275] outline-none font-mono text-sm leading-relaxed"
              value={formData.content} onChange={e => setFormData({...formData, content: e.target.value})}
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <button 
              type="button" onClick={onCancel}
              className="px-5 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-100 font-bold transition-colors"
            >
              취소
            </button>
            <button 
              type="submit" disabled={isSaving}
              className="flex items-center gap-1.5 px-6 py-2 bg-[#008275] hover:bg-[#00665b] text-white rounded font-bold transition-colors disabled:opacity-50"
            >
              <Save size={18} /> {isSaving ? '저장 중...' : '문서 저장'}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}