import { FileText, Calculator, MapPinned, Users, Cloud, Images, Activity, Truck, ShieldCheck, CircleHelp } from 'lucide-react'

export const modules = [
  { id:'editor', title:'Quotation Editor', shortTitle:'Quotation Studio', description:'Create professional quotations with freight calculations, GST and A4 PDF export.', category:'Documents', icon:FileText, color:'red', path:'/editor', tag:'Popular', homeOrder:1, tags:['A4 PDF Export','Freight Matrix','GST Calculation'] },
  { id:'calculator-hub', title:'Calculator Hub', shortTitle:'Calculator Hub', description:'Access APML Lite, vehicle freight, bike, storage and local shifting calculators.', category:'Calculators', icon:Calculator, color:'amber', path:'/calculator-hub', homeOrder:2, tags:['APML Lite','Vehicle Freight','Local Shifting'] },
  { id:'directory', title:'Branch Directory', shortTitle:'Hub Directory', description:'Find APML hubs, branch addresses, in-charge details and direct contacts.', category:'People', icon:MapPinned, color:'green', path:'/directory', homeOrder:3, tags:['Pan-India Hubs','Locations','Contacts'] },
  { id:'field-officer', title:'Field Officer Directory', shortTitle:'Field Officers', description:'Browse field officer contacts, APM codes and regional coverage.', category:'People', icon:Users, color:'violet', path:'/field-officer', homeOrder:4, tags:['APM Codes','Regional Coverage'] },
  { id:'drive', title:'APML Drive', shortTitle:'Cloud Drive', description:'Store, organise and access shared documents, PDFs and work files.', category:'Workspace', icon:Cloud, color:'blue', path:'/drive', homeOrder:5, tags:['Folder Tree','Direct Links','Downloads'] },
  { id:'gallery', title:'Standards & Gallery', shortTitle:'Gallery', description:'Browse visual packing standards, reference images and operational media.', category:'Workspace', icon:Images, color:'pink', path:'/gallery', homeOrder:6, tags:['Packing Standards','Cloud Sync'] },
  { id:'system-health', title:'System Health', description:'Check service status and connected platform services.', category:'Management', icon:Activity, color:'amber', path:'/system-health' },
  { id:'about', title:'About APML Portal', description:'Learn about the portal, its purpose and useful links.', category:'Information', icon:CircleHelp, color:'slate', path:'/about' }
]
export const homeModules = modules
  .filter((module) => typeof module.homeOrder === 'number')
  .sort((a, b) => a.homeOrder - b.homeOrder)

export const calculatorQuickLinks = [
  { label:'APML Lite', path:'/apml-lite' },
  { label:'Local Rate', path:'/local-rate' },
  { label:'Car Rate', path:'/car-rate' },
  { label:'Bike Rate', path:'/bike-rate' },
  { label:'Storage Rate', path:'/storage-rate' }
]

export const categories = ['All tools','Documents','Calculators','People','Workspace','Management','Utilities','Information']