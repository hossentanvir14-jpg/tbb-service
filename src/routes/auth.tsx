import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Eye, EyeOff, LogIn, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import "@lovable.dev/cloud-auth-js/styles.css";
import { ForgotPassword } from "@/components/auth/ForgotPassword";
import { ensureIpAccess, IP_RESTRICTED_MESSAGE } from "@/lib/ip-access";
import { signInWithIpCheck } from "@/lib/ip-allowlist.functions";
import { establishAdminSession, loginErrorMessage, readRememberedEmail, rememberAdminEmail } from "@/lib/admin-login";
export const Route=createFileRoute("/auth")({head:()=>({meta:[{title:"Admin sign in — TBB Service Portal"},{name:"description",content:"Secure administrator sign in for TBB Service Portal."},{property:"og:title",content:"Admin sign in — TBB Service Portal"},{property:"og:description",content:"Administrator account access for the service portal."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary"},{name:"robots",content:"noindex"}]}),component:AuthPage});
function AuthPage(){
  const navigate=useNavigate();const [mode,setMode]=useState<"login"|"register"|"forgot">("login");const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [name,setName]=useState("");const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);const [show,setShow]=useState(false);
  // Remembered admin account: only the email address is kept on this device, never the password.
  const [remembered,setRemembered]=useState<string|null>(null);const submitting=useRef(false);
  useEffect(()=>{const r=readRememberedEmail();if(r){setRemembered(r);setEmail(r);}},[]);
  function forget(){rememberAdminEmail(null);setRemembered(null);setEmail("");setPassword("");setMessage("");}
  useEffect(()=>{
    let active=true;
    void (async()=>{
      const {data,error}=await supabase.auth.getUser();
      if(!active||submitting.current)return;
      if(error){if(error.name!=="AuthSessionMissingError")setMessage(loginErrorMessage(error));return;}
      if(!data.user)return;
      await ensureIpAccess("sign_in");
      if(!active||submitting.current)return;
      if(data.user.email)rememberAdminEmail(data.user.email);
      await navigate({to:"/admin",replace:true});
    })().catch(error=>{if(active&&!submitting.current)setMessage(loginErrorMessage(error));});
    return()=>{active=false;};
  },[navigate]);
  async function submit(e:FormEvent){e.preventDefault();if(submitting.current)return;submitting.current=true;setBusy(true);setMessage("");try {
    if(mode==="forgot") {const r=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+"/reset-password"});if(r.error)throw r.error;setMessage("Check your email for a password reset link.");}
    else if(mode==="register") {const r=await supabase.auth.signUp({email,password,options:{data:{display_name:name},emailRedirectTo:window.location.origin+"/auth"}});if(r.error)throw r.error;setMessage("Check your email to confirm your account. An authorized Super Admin must approve CMS access.");}
    else {
      // The server checks the network before the password is tried; a refused network never gets a session.
      const r=await signInWithIpCheck({data:{email,password}});
      if(!r.ok){setMessage(r.restricted?IP_RESTRICTED_MESSAGE:(r.error??"Sign in failed"));return;}
      const user=await establishAdminSession(r,{
        install:async session=>{const result=await supabase.auth.setSession({access_token:session.accessToken,refresh_token:session.refreshToken});if(result.error)throw result.error;},
        verifyNetwork:()=>ensureIpAccess("sign_in"),
        verifyUser:async()=>{const result=await supabase.auth.getUser();if(result.error)throw result.error;return result.data.user;},
        clearLocalSession:()=>supabase.auth.signOut({scope:"local"}),
      });
      rememberAdminEmail(user.email??email);await navigate({to:"/admin",replace:true});}
  }catch(e){setMessage(loginErrorMessage(e));}finally{submitting.current=false;setBusy(false);}}
  async function social(provider:"google"|"lovable"){
    if(submitting.current)return;submitting.current=true;setBusy(true);setMessage("");
    try{
      const r=await lovable.auth.signInWithOAuth(provider,{redirect_uri:window.location.origin+"/auth"});
      if(r.error)throw r.error;
      if(!r.redirected){await ensureIpAccess("sign_in");const result=await supabase.auth.getUser();if(result.error)throw result.error;if(!result.data.user)throw new Error("Your session could not be verified. Please sign in again.");if(result.data.user.email)rememberAdminEmail(result.data.user.email);await navigate({to:"/admin",replace:true});}
    }catch(e){setMessage(loginErrorMessage(e));}finally{submitting.current=false;setBusy(false);}
  }
  return <main className="flex min-h-screen items-center justify-center bg-background px-5 py-12"><div className="w-full max-w-md"><Link to="/" className="text-sm font-medium text-primary">← TBB Service Portal</Link><ShieldCheck className="mt-8 size-9 text-primary"/><h1 className="mt-4 text-3xl font-semibold">{mode==="login"?"Admin sign in":mode==="register"?"Create your account":"Reset password"}</h1>{mode==="forgot"?<ForgotPassword initialEmail={email} onDone={(e)=>{rememberAdminEmail(e);setRemembered(e);setEmail(e);setPassword("");setMode("login");setMessage("Password changed. Sign in with your new password.");}}/>:<form onSubmit={submit} className="mt-8 space-y-4">{mode==="register"&&<label className="block text-sm">Display name<input required className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2" value={name} onChange={e=>setName(e.target.value)}/></label>}{mode==="login"&&remembered?<div className="rounded-lg border border-primary/25 bg-primary-soft/60 px-3 py-2.5 text-sm"><p className="text-muted-foreground">Signing in as</p><p className="break-all font-medium">{remembered}</p><input type="email" hidden readOnly autoComplete="username" value={remembered}/><Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={forget}>Use another account</Button></div>:<label className="block text-sm">Email<input type="email" required autoComplete="email" className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2" value={email} onChange={e=>setEmail(e.target.value)}/></label>}{<label className="block text-sm">Password<span className="relative mt-1 block"><input type={show?"text":"password"} minLength={mode==="register"?8:undefined} required autoComplete={mode==="register"?"new-password":"current-password"} className="w-full rounded-md border border-input bg-card py-2 pe-11 ps-3" value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" aria-label={show?"Hide password":"Show password"} aria-pressed={show} onClick={()=>setShow(v=>!v)} className="absolute inset-y-0 end-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground">{show?<EyeOff className="size-4"/>:<Eye className="size-4"/>}</button></span></label>}<Button className="w-full" disabled={busy} type="submit"><LogIn/>{busy?"Please wait…":mode==="login"?"Sign in":"Create account"}</Button></form>}{mode!=="forgot"&&message&&<p role="status" className={`mt-4 whitespace-pre-line break-words text-sm ${message===IP_RESTRICTED_MESSAGE?"rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive":"text-primary"}`}>{message}</p>}{mode!=="forgot"&&<div className="mt-5 space-y-2"><Button variant="outline" className="h-10 w-full bg-card text-card-foreground" disabled={busy} onClick={()=>void social("google")}><svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Continue with Google</Button><Button variant="outline" className="lovable-auth-button w-full" disabled={busy} onClick={()=>void social("lovable")}>Continue with Lovable</Button></div>}<div className="mt-4 flex flex-wrap justify-between gap-2"><Button variant="link" onClick={()=>{setMode(mode==="register"?"login":"register");setMessage("");}}>{mode==="register"?"Sign in instead":"Create account"}</Button><Button variant="link" onClick={()=>{setMode(mode==="forgot"?"login":"forgot");setMessage("");}}>{mode==="forgot"?"Back to sign in":"Forgot password?"}</Button></div></div></main>;
}