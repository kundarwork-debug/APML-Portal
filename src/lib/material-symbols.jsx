import React from 'react'

const glyphs = {
  "ArrowDown": "arrow_downward",
  "ArrowUp": "arrow_upward",
  "ArrowUpRight": "north_east",
  "Pencil": "edit",
  "Grid2X2": "grid_view",
  "Activity": "monitoring",
  "FileText": "description",
  "Cloud": "cloud",
  "Images": "photo_library",
  "MapPinned": "location_on",
  "Users": "groups",
  "Calculator": "calculate",
  "Truck": "local_shipping",
  "ChevronRight": "chevron_right",
  "ChevronDown": "expand_more",
  "Home": "home",
  "LockKeyhole": "lock",
  "CircleHelp": "help",
  "LifeBuoy": "support",
  "ExternalLink": "open_in_new",
  "Github": "code",
  "Mail": "mail",
  "BookOpen": "menu_book",
  "ShieldCheck": "verified_user",
  "Scale": "balance",
  "Search": "search",
  "X": "close",
  "ArrowRight": "arrow_forward",
  "HardDrive": "hard_drive",
  "LogIn": "login",
  "ArrowLeft": "arrow_back",
  "RefreshCw": "refresh",
  "Construction": "construction",
  "CheckCircle2": "check_circle",
  "AlertTriangle": "warning",
  "CloudOff": "cloud_off",
  "Globe": "language",
  "Server": "dns",
  "Database": "database",
  "Wifi": "wifi",
  "Package": "inventory_2",
  "Smartphone": "smartphone",
  "Clock3": "schedule",
  "FileDown": "download",
  "XCircle": "cancel",
  "Download": "download",
  "FileSearch": "find_in_page",
  "Upload": "upload",
  "Image": "image",
  "Video": "videocam",
  "File": "insert_drive_file",
  "AlertCircle": "error",
  "Plus": "add",
  "CloudUpload": "cloud_upload",
  "Trash2": "delete",
  "RotateCcw": "undo",
  "LogOut": "logout",
  "Phone": "call",
  "BriefcaseBusiness": "business_center",
  "LoaderCircle": "progress_activity",
  "ZoomIn": "zoom_in",
  "ZoomOut": "zoom_out",
  "ChevronLeft": "chevron_left",
  "CarFront": "directions_car",
  "ReceiptText": "receipt_long",
  "Route": "route",
  "Folder": "folder",
  "FileSpreadsheet": "description",
  "FileImage": "image",
  "FileVideo": "movie",
  "FileArchive": "folder_zip",
  "FolderPlus": "create_new_folder",
  "Link2": "link",
  "Eye": "visibility",
  "Monitor": "desktop_windows",
  "Tablet": "tablet",
  "MapPin": "location_on",
  "Copy": "content_copy",
  "Gavel": "gavel",
  "MessageCircle": "chat_bubble",
  "Grid3X3": "grid_on"
}
function MaterialSymbol({size=24,className='',style={},color,...props},ref){
 const name=glyphs[props.iconName]||'circle'
 return <span ref={ref} className={['material-symbols-rounded',className].filter(Boolean).join(' ')} style={{fontSize:size,color,...style}} aria-hidden={props['aria-hidden']??true} title={props.title}>{name}</span>
}
const makeIcon=name=>React.forwardRef((props,ref)=><MaterialSymbol {...props} iconName={name} ref={ref}/>);
export const ArrowDown=makeIcon('ArrowDown')
export const ArrowUp=makeIcon('ArrowUp')
export const ArrowUpRight=makeIcon('ArrowUpRight')
export const Pencil=makeIcon('Pencil')
export const Grid2X2=makeIcon('Grid2X2')
export const Activity=makeIcon('Activity')
export const FileText=makeIcon('FileText')
export const Cloud=makeIcon('Cloud')
export const Images=makeIcon('Images')
export const MapPinned=makeIcon('MapPinned')
export const Users=makeIcon('Users')
export const Calculator=makeIcon('Calculator')
export const Truck=makeIcon('Truck')
export const ChevronRight=makeIcon('ChevronRight')
export const ChevronDown=makeIcon('ChevronDown')
export const Home=makeIcon('Home')
export const LockKeyhole=makeIcon('LockKeyhole')
export const CircleHelp=makeIcon('CircleHelp')
export const LifeBuoy=makeIcon('LifeBuoy')
export const ExternalLink=makeIcon('ExternalLink')
export const Github=makeIcon('Github')
export const Mail=makeIcon('Mail')
export const BookOpen=makeIcon('BookOpen')
export const ShieldCheck=makeIcon('ShieldCheck')
export const Scale=makeIcon('Scale')
export const Search=makeIcon('Search')
export const X=makeIcon('X')
export const ArrowRight=makeIcon('ArrowRight')
export const HardDrive=makeIcon('HardDrive')
export const LogIn=makeIcon('LogIn')
export const ArrowLeft=makeIcon('ArrowLeft')
export const RefreshCw=makeIcon('RefreshCw')
export const Construction=makeIcon('Construction')
export const CheckCircle2=makeIcon('CheckCircle2')
export const AlertTriangle=makeIcon('AlertTriangle')
export const CloudOff=makeIcon('CloudOff')
export const Globe=makeIcon('Globe')
export const Server=makeIcon('Server')
export const Database=makeIcon('Database')
export const Wifi=makeIcon('Wifi')
export const Package=makeIcon('Package')
export const Smartphone=makeIcon('Smartphone')
export const Clock3=makeIcon('Clock3')
export const FileDown=makeIcon('FileDown')
export const XCircle=makeIcon('XCircle')
export const Download=makeIcon('Download')
export const FileSearch=makeIcon('FileSearch')
export const Upload=makeIcon('Upload')
export const Image=makeIcon('Image')
export const Video=makeIcon('Video')
export const File=makeIcon('File')
export const AlertCircle=makeIcon('AlertCircle')
export const Plus=makeIcon('Plus')
export const CloudUpload=makeIcon('CloudUpload')
export const Trash2=makeIcon('Trash2')
export const RotateCcw=makeIcon('RotateCcw')
export const LogOut=makeIcon('LogOut')
export const Phone=makeIcon('Phone')
export const BriefcaseBusiness=makeIcon('BriefcaseBusiness')
export const LoaderCircle=makeIcon('LoaderCircle')
export const ZoomIn=makeIcon('ZoomIn')
export const ZoomOut=makeIcon('ZoomOut')
export const ChevronLeft=makeIcon('ChevronLeft')
export const CarFront=makeIcon('CarFront')
export const ReceiptText=makeIcon('ReceiptText')
export const Route=makeIcon('Route')
export const Folder=makeIcon('Folder')
export const FileSpreadsheet=makeIcon('FileSpreadsheet')
export const FileImage=makeIcon('FileImage')
export const FileVideo=makeIcon('FileVideo')
export const FileArchive=makeIcon('FileArchive')
export const FolderPlus=makeIcon('FolderPlus')
export const Link2=makeIcon('Link2')
export const Eye=makeIcon('Eye')
export const Monitor=makeIcon('Monitor')
export const Tablet=makeIcon('Tablet')
export const MapPin=makeIcon('MapPin')
export const Copy=makeIcon('Copy')
export const Gavel=makeIcon('Gavel')
export const MessageCircle=makeIcon('MessageCircle')
export const Grid3X3=makeIcon('Grid3X3')
