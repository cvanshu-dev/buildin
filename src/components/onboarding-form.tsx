"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Role = "BRAND" | "CREATOR";
const industries = ["Fashion & Apparel","Beauty & Personal Care","Technology","Food & Beverage","Health & Wellness","Travel & Hospitality","Home & Lifestyle","Education","Entertainment","Automotive","Finance","E-commerce","Sports & Fitness","Other"];
const categories = ["Fashion","Beauty","Lifestyle","Travel","Food","Technology","Gaming","Fitness","Health","Education","Parenting","Finance","Automotive","Entertainment","Photography","Comedy","Art & Design"];
const specialties = ["UGC","Influencer Marketing","Product Reviews","Unboxing","Modeling","Photography","Videography","Reels & Shorts","Tutorials","Lifestyle Content","Travel Content","Food Styling","Fitness Content","Beauty Content","Voiceover","Live Streaming","Event Coverage"];
const cities = ["Lucknow","Delhi","Mumbai","Bengaluru","Hyderabad","Chennai","Kolkata","Pune","Ahmedabad","Jaipur","Chandigarh","Noida","Gurugram","Indore","Bhopal","Patna","Varanasi","Kanpur"];
const states = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Delhi"];
const inputClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-900 focus:ring-4 focus:ring-slate-900/5";
const labelClass = "block text-sm font-semibold text-slate-700";

function MultiSelectDropdown({ title, items, selected, onChange }: { title: string; items: string[]; selected: string[]; onChange: (value: string[]) => void }) {
 const [open,setOpen] = useState(false);
 const [query,setQuery] = useState("");
 const filtered = items.filter(item => item.toLowerCase().includes(query.toLowerCase()));
 const toggle = (item:string) => onChange(selected.includes(item) ? selected.filter(value=>value!==item) : [...selected,item]);
 return <fieldset className="space-y-3">
  <div className="flex items-center justify-between gap-3"><div><legend className="text-sm font-semibold text-slate-900">{title}</legend><p className="mt-1 text-xs text-slate-500">Select all that apply. You can change these later.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{selected.length} selected</span></div>
  <div className="relative">
   <button type="button" aria-expanded={open} onClick={()=>setOpen(value=>!value)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left text-sm shadow-sm transition hover:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-900/5"><span className={selected.length?"font-medium text-slate-900":"text-slate-400"}>{selected.length ? selected.slice(0,2).join(", ")+(selected.length>2?" +"+(selected.length-2)+" more":"") : "Choose "+title.toLowerCase()}</span><span className="text-xs font-semibold text-slate-700">{open?"Close options":"View options"} <span className={"ml-1 inline-block transition-transform "+(open?"rotate-180":"")}>⌄</span></span></button>
   {open && <div className="absolute z-30 mt-2 w-full rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl"><input autoFocus value={query} onChange={event=>setQuery(event.target.value)} placeholder={"Search "+title.toLowerCase()} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-900"/><div className="mt-2 max-h-52 overflow-y-auto">{filtered.map(item=><button key={item} type="button" onClick={()=>toggle(item)} aria-pressed={selected.includes(item)} className={"flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm "+(selected.includes(item)?"bg-slate-900 font-medium text-white":"text-slate-700 hover:bg-slate-50")}><span>{item}</span><span>{selected.includes(item)?"✓":"＋"}</span></button>)}{!filtered.length&&<p className="p-4 text-center text-sm text-slate-500">No matches found.</p>}</div><div className="mt-2 flex justify-between border-t border-slate-100 pt-2"><button type="button" onClick={()=>onChange([])} className="text-xs text-slate-500 hover:text-red-600">Clear all</button><button type="button" onClick={()=>{setOpen(false);setQuery("");}} className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">Done</button></div></div>}
  </div>
  {selected.length>0&&<div className="flex flex-wrap gap-2">{selected.map(item=><span key={item} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">{item}<button type="button" aria-label={"Remove "+item} onClick={()=>toggle(item)} className="ml-1 text-slate-500 hover:text-red-600">×</button></span>)}</div>}
 </fieldset>;
}

export function OnboardingForm() {
 const [role,setRole] = useState<Role>("BRAND");
 const [step,setStep] = useState(-1);
 const [error,setError] = useState("");
 const [loading,setLoading] = useState(false);
 const [pin,setPin] = useState("");
 const [pinLoading,setPinLoading] = useState(false);
 const [cats,setCats] = useState<string[]>([]);
 const [specs,setSpecs] = useState<string[]>([]);
 const [v,setV] = useState({brandName:"",website:"",industry:"",description:"",displayName:"",bio:"",city:"",state:"",address:"",contactName:"",contactEmail:"",phone:"",gstin:"",languages:""});
 const router = useRouter();
 const set = (key:keyof typeof v,value:string) => setV(previous=>({...previous,[key]:value}));
 const total = 3;
 const progress = ((step+1)/total)*100;
 async function pinChange(raw:string) {
  const code=raw.replace(/\\D/g,"").slice(0,6); setPin(code); if(code.length!==6)return;
  setPinLoading(true);
  try { const response=await fetch("https://api.postalpincode.in/pincode/"+code); const data=await response.json(); const office=data?.[0]?.PostOffice?.[0]; if(office){set("city",office.District||office.Block||"");set("state",office.State||"");setError("");}else setError("PIN code not found. You can enter your city and state manually."); }
  catch { setError("PIN lookup is unavailable. Enter your location manually."); }
  finally { setPinLoading(false); }
 }
 const field=(key:keyof typeof v,title:string,placeholder:string,required=false,type="text")=><label className={labelClass}>{title}{required?" *":""}<input required={required} type={type} className={inputClass} placeholder={placeholder} value={v[key]} onChange={event=>set(key,event.target.value)}/></label>;
 const location=<div className="space-y-4">
  <label className={labelClass}>PIN code <span className="font-normal text-slate-400">· Optional</span><input inputMode="numeric" maxLength={6} className={inputClass} placeholder="Enter 6-digit PIN code" value={pin} onChange={event=>void pinChange(event.target.value)}/><span className="mt-1 block text-xs font-normal text-slate-500">{pinLoading?"Finding your location…":"We’ll use this to fill your city and state automatically."}</span></label>
  <datalist id="buildin-cities">{cities.map(city=><option key={city} value={city}/>)}</datalist><datalist id="buildin-states">{states.map(state=><option key={state} value={state}/>)}</datalist>
  <div className="grid gap-4 sm:grid-cols-2"><label className={labelClass}>City<input list="buildin-cities" className={inputClass} placeholder="Start typing your city" value={v.city} onChange={event=>set("city",event.target.value)}/></label><label className={labelClass}>State *<input required list="buildin-states" className={inputClass} placeholder="Select your state" value={v.state} onChange={event=>set("state",event.target.value)}/></label></div>
 </div>;
 function validateStep() {
  if(step===0) {
   if(role==="BRAND"&&(!v.brandName.trim()||!v.industry))return "Add your brand name and choose an industry to continue.";
   if(role==="CREATOR"&&!v.displayName.trim())return "Add a creator display name to continue.";
  }
  if(step===2) {
   if(role==="BRAND"&&(!v.contactName.trim()||!v.phone.trim()))return "Contact person and phone number are required.";
   if(role==="CREATOR"&&(!v.phone.trim()||!v.state.trim()))return "Add your contact number and state to continue.";
  }
  return "";
 }
 function next() { const message=validateStep(); if(message){setError(message);return;} setError("");setStep(value=>Math.min(total-1,value+1)); }
 async function submit() {
  const message=validateStep();if(message){setError(message);return;}
  setLoading(true);setError("");
  const payload=role==="BRAND"?{role,brandName:v.brandName,website:v.website,industry:v.industry,description:v.description,city:v.city,state:v.state,address:v.address,contactName:v.contactName,contactEmail:v.contactEmail,phone:v.phone,gstin:v.gstin}:{role,displayName:v.displayName,bio:v.bio,city:v.city,state:v.state,categories:cats,specialties:specs,languages:v.languages.split(",").map(item=>item.trim()).filter(Boolean),phone:v.phone};
  try { const response=await fetch("/api/onboarding",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to save your details.");router.replace(data.redirectTo);router.refresh(); }
  catch(exception){setError(exception instanceof Error?exception.message:"Something went wrong. Please try again.");}
  finally{setLoading(false);}
 }
 const headings=role==="BRAND"?[{eyebrow:"YOUR BUSINESS",title:"Tell us about your brand",description:"A few details help us connect you with the right creators."},{eyebrow:"WHERE YOU’RE BASED",title:"Where is your business?",description:"Set your location so creators can discover relevant opportunities."},{eyebrow:"YOUR POINT OF CONTACT",title:"Who should we reach out to?",description:"Add the person who will manage creator partnerships."}]:[{eyebrow:"YOUR CREATOR PROFILE",title:"Let’s introduce you",description:"Give brands a clear first impression of who you are."},{eyebrow:"YOUR CONTENT",title:"What do you create?",description:"Choose the topics and formats that best represent your work."},{eyebrow:"YOUR DETAILS",title:"Where can we reach you?",description:"Your contact number stays private from brands."}];
 const current = step >= 0 ? headings[step] : null;
 return <main className="mx-auto min-h-screen w-full bg-[#f7f8f7] px-4 py-10 text-slate-900 sm:px-6 sm:py-14">
  <div className="mx-auto max-w-3xl">
   <header className="mb-10 flex items-center justify-between"><div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-lg font-black text-white">b</span><span className="text-xl font-bold tracking-tight text-slate-950">buildin</span></div><span className="text-xs font-medium text-slate-400">A simpler way to collaborate</span></header>
   {step === -1 ? <div className="mx-auto max-w-2xl pt-8 sm:pt-14">
    <div className="text-center"><p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">LET’S GET YOU STARTED</p><h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">How will you use Buildin?</h1><p className="mx-auto mt-3 max-w-md text-base leading-7 text-slate-500">Choose the option that fits you. We’ll only ask for the details needed to get you started.</p></div>
    <div className="mt-10 grid gap-4 sm:grid-cols-2">
     <button type="button" onClick={()=>{setRole("BRAND");setError("");setStep(0);}} className="group rounded-3xl border border-slate-200 bg-white p-7 text-left shadow-sm transition duration-200 hover:-translate-y-1 hover:border-slate-400 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-slate-900/10">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-2xl">✳</span><span className="mt-6 block text-xl font-semibold text-slate-950">I’m a brand</span><span className="mt-2 block min-h-12 text-sm leading-6 text-slate-500">Find creators, launch campaigns and build partnerships for your business.</span><span className="mt-7 flex items-center justify-between border-t border-slate-100 pt-4 text-sm font-semibold text-slate-800">Continue as a brand <span className="transition-transform group-hover:translate-x-1">→</span></span>
     </button>
     <button type="button" onClick={()=>{setRole("CREATOR");setError("");setStep(0);}} className="group rounded-3xl border border-slate-200 bg-white p-7 text-left shadow-sm transition duration-200 hover:-translate-y-1 hover:border-slate-400 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-slate-900/10">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-2xl">✦</span><span className="mt-6 block text-xl font-semibold text-slate-950">I’m a creator</span><span className="mt-2 block min-h-12 text-sm leading-6 text-slate-500">Showcase your content, get discovered and work with brands you love.</span><span className="mt-7 flex items-center justify-between border-t border-slate-100 pt-4 text-sm font-semibold text-slate-800">Continue as a creator <span className="transition-transform group-hover:translate-x-1">→</span></span>
     </button>
    </div>
    <p className="mt-7 text-center text-xs text-slate-400">Not sure yet? You can always update your profile later.</p>
   </div> : <div className="mx-auto max-w-2xl">
    <button type="button" onClick={()=>{setError("");setStep(step===0?-1:step-1);}} className="mb-7 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-950">← <span>{step===0?"Change account type":"Back"}</span></button>
    <div className="mb-7"><div className="flex items-center justify-between text-xs font-semibold text-slate-500"><span>{role==="BRAND"?"BRAND SETUP":"CREATOR SETUP"}</span><span>Step {step+1} of {total}</span></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-slate-950 transition-all duration-300" style={{width:progress+"%"}}/></div></div>
    <div className="mb-7"><p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">{current?.eyebrow}</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">{current?.title}</h1><p className="mt-3 text-sm leading-6 text-slate-500 sm:text-base">{current?.description}</p></div>
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
     {step===0&&(role==="BRAND"?<div className="space-y-5">{field("brandName","Brand or company name","e.g. Northstar Studio",true)}<label className={labelClass}>Industry *<select required className={inputClass} value={v.industry} onChange={event=>set("industry",event.target.value)}><option value="">Choose your industry</option>{industries.map(item=><option key={item} value={item}>{item}</option>)}</select></label>{field("website","Website","https://yourbrand.com",false,"url")}<label className={labelClass}>A little about your brand <span className="font-normal text-slate-400">· Optional</span><textarea rows={3} className={inputClass} placeholder="What do you make, sell or stand for?" value={v.description} onChange={event=>set("description",event.target.value)}/></label></div>:<div className="space-y-5">{field("displayName","Creator or channel name","How brands will see you",true)}<label className={labelClass}>Your introduction <span className="font-normal text-slate-400">· Optional</span><textarea rows={3} className={inputClass} placeholder="What do you create? A sentence or two is enough." value={v.bio} onChange={event=>set("bio",event.target.value)}/></label></div>)}
     {step===1&&(role==="BRAND"?<div className="space-y-5">{location}{field("address","Street address","Area, building or street",false)}</div>:<div className="space-y-6"><MultiSelectDropdown title="Content categories" items={categories} selected={cats} onChange={setCats}/><div className="border-t border-slate-100 pt-5"><MultiSelectDropdown title="Creator specialties" items={specialties} selected={specs} onChange={setSpecs}/></div><label className={labelClass}>Languages you create in <span className="font-normal text-slate-400">· Optional</span><input className={inputClass} placeholder="English, Hindi" value={v.languages} onChange={event=>set("languages",event.target.value)}/><span className="mt-1 block text-xs font-normal text-slate-500">Separate multiple languages with commas.</span></label></div>)}
     {step===2&&(role==="BRAND"?<div className="space-y-5"><div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm font-semibold text-slate-900">One last thing — who should we contact?</p><p className="mt-1 text-xs leading-5 text-slate-500">This helps keep campaign conversations with the right person.</p></div><div className="grid gap-4 sm:grid-cols-2">{field("contactName","Contact person","Full name",true)}{field("phone","Phone number","+91 98765 43210",true,"tel")}{field("contactEmail","Business email","name@company.com",false,"email")}{field("gstin","GSTIN","Optional",false)}</div></div>:<div className="space-y-5">{location}<div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><span>🔒</span> Your number stays private</div><p className="mt-1 text-xs leading-5 text-emerald-800">It won’t appear on your public profile or be shared with brands. Only authorized Buildin administrators can access it.</p>{field("phone","Private contact number","+91 98765 43210",true,"tel")}</div></div>)}
     {error&&<p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
     <div className="mt-8 flex items-center gap-3 border-t border-slate-100 pt-5"><button type="button" onClick={()=>{setError("");setStep(step===0?-1:step-1);}} className="rounded-xl border border-slate-200 px-5 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">← Back</button>{step<total-1?<button type="button" disabled={pinLoading} onClick={next} className="flex-1 rounded-xl bg-slate-950 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50">Next step <span className="ml-1">→</span></button>:<button type="button" disabled={loading||pinLoading} onClick={submit} className="flex-1 rounded-xl bg-slate-950 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50">{loading?"Creating your account…":"Complete setup ✓"}</button>}</div>
     <p className="mt-4 text-center text-xs text-slate-400">Your progress stays here while you move between steps.</p>
    </section>
   </div>}
  </div>
 </main>;
}
