import {createRoot} from 'react-dom/client'
import {BrowserRouter,Navigate,Route,Routes} from 'react-router-dom'
import {QueryClientProvider,useQuery} from '@tanstack/react-query'
import {Toaster} from 'sonner'
import '@fontsource-variable/inter'
import './style.css'
import {api,client,logout} from './services/api'
import type {Me} from './types'
import {Auth,Onboard} from './pages/Auth'
import {Loading} from './components/common'
import {Workspace} from './layouts/Workspace'
function Root(){
 const token=sessionStorage.getItem('token')
 const me=useQuery({queryKey:['me'],queryFn:()=>api<Me>('/me'),enabled:!!token})
 if(!token)return <Routes><Route path="/login" element={<Auth/>}/><Route path="/signup" element={<Auth key="signup" signup/>}/><Route path="*" element={<Navigate replace to="/login"/>}/></Routes>
 if(me.error)return <div className="center">{me.error.message}<button onClick={()=>me.refetch()}>Retry</button><button onClick={logout}>Sign out</button></div>
 if(!me.data)return <Loading/>
 return me.data.workspace?<Workspace me={me.data}/>:<Onboard/>
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={client}><BrowserRouter><Root/><Toaster richColors position="bottom-right"/></BrowserRouter></QueryClientProvider>)
