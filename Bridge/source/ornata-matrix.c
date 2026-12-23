// Local Ornata Chroma-only RGB relay, using pinned librazermacos protocol helpers.
// This accepts only four RGB triples and never captures input or touches firmware.
#include <IOKit/IOKitLib.h>
#include <IOKit/usb/IOUSBLib.h>
#include <IOKit/IOCFPlugIn.h>
#include <CoreFoundation/CoreFoundation.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <unistd.h>
#include <razercommon.h>
#include <razerchromacommon.h>
#include <razerkbd_driver.h>
static int number(io_service_t service, CFStringRef key) {
 CFTypeRef p=IORegistryEntryCreateCFProperty(service,key,kCFAllocatorDefault,0); int n=-1;
 if(p){if(CFGetTypeID(p)==CFNumberGetTypeID())CFNumberGetValue(p,kCFNumberIntType,&n);CFRelease(p);} return n;
}
static IOUSBDeviceInterface **open_ornata(void){
 CFMutableDictionaryRef d=IOServiceMatching(kIOUSBDeviceClassName);io_iterator_t it=0;io_service_t target=0,item;int count=0;
 if(!d||IOServiceGetMatchingServices(kIOMainPortDefault,d,&it)!=kIOReturnSuccess)return NULL;
 while((item=IOIteratorNext(it))){if(number(item,CFSTR("idVendor"))==0x1532&&number(item,CFSTR("idProduct"))==0x021e){count++;if(!target){target=item;continue;}}IOObjectRelease(item);}IOObjectRelease(it);
 if(count!=1){if(target)IOObjectRelease(target);fprintf(stderr,"Expected exactly one Ornata (1532:021E), found %d\n",count);return NULL;}
 IOCFPlugInInterface **plugin=NULL;SInt32 score=0;IOReturn rc=IOCreatePlugInInterfaceForService(target,kIOUSBDeviceUserClientTypeID,kIOCFPlugInInterfaceID,&plugin,&score);IOObjectRelease(target);
 if(rc!=kIOReturnSuccess||!plugin){fprintf(stderr,"USB plug-in interface failed: %08x\n",rc);return NULL;}
 IOUSBDeviceInterface **dev=NULL;HRESULT hr=(*plugin)->QueryInterface(plugin,CFUUIDGetUUIDBytes(kIOUSBDeviceInterfaceID),(LPVOID*)&dev);(*plugin)->Release(plugin);
 if(hr||!dev){fprintf(stderr,"USB query interface failed\n");return NULL;}
 UInt16 vid=0,pid=0;(*dev)->GetDeviceVendor(dev,&vid);(*dev)->GetDeviceProduct(dev,&pid);if(vid!=0x1532||pid!=0x021e){(*dev)->Release(dev);return NULL;}
 rc=(*dev)->USBDeviceOpen(dev);if(rc!=kIOReturnSuccess){fprintf(stderr,"USB open failed: %08x; no color commands sent\n",rc);(*dev)->Release(dev);return NULL;}return dev;
}
static int send_checked(IOUSBDeviceInterface **dev,struct razer_report *q,struct razer_report *a){
 q->crc=razer_calculate_crc(q);
 for(int retry=0;retry<4;retry++){
  memset(a,0,sizeof *a);
  IOReturn rc=razer_get_usb_response(dev,1,q,1,a,RAZER_BLACKWIDOW_CHROMA_WAIT_MIN_US);
  if(rc==kIOReturnSuccess && a->status==RAZER_CMD_SUCCESSFUL && a->command_class==q->command_class && a->command_id.id==q->command_id.id && a->remaining_packets==q->remaining_packets){usleep(1500);return 1;}
  // BUSY on this idempotent, volatile RGB transaction: bounded retry only.
  if(rc==kIOReturnSuccess && a->status==RAZER_CMD_BUSY && a->command_class==q->command_class && a->command_id.id==q->command_id.id && retry<3){usleep((retry+1)*5000);continue;}
  fprintf(stderr,"RGB response failed rc=%08x status=%02x class=%02x command=%02x\n",rc,a->status,a->command_class,a->command_id.id);return 0;
 }return 0;
}
int main(int argc,char **argv){
 setvbuf(stdout,NULL,_IOLBF,0);IOUSBDeviceInterface **dev=open_ornata();if(!dev)return 2;
 struct razer_report a,q=razer_chroma_extended_matrix_get_brightness(VARSTORE,BACKLIGHT_LED);
 if(!send_checked(dev,&q,&a)){fprintf(stderr,"Read-only brightness validation failed; stopping\n");(*dev)->USBDeviceClose(dev);(*dev)->Release(dev);return 3;}
 printf("READY brightness=%u/255\n",a.arguments[2]);
 if(argc==1||strcmp(argv[1],"--stream")){(*dev)->USBDeviceClose(dev);(*dev)->Release(dev);return 0;}
 char line[256];unsigned char rgb[4][3];int exit_code=0;
 while(fgets(line,sizeof line,stdin)){
  char *p=line;int bad=0;for(int z=0;z<4;z++)for(int k=0;k<3;k++){char *end=NULL;long v=strtol(p,&end,10);if(end==p||v<0||v>255){bad=1;break;}rgb[z][k]=(unsigned char)v;p=end;if(bad)break;}
  while(*p==' '||*p=='\t'||*p=='\r'||*p=='\n')p++;if(bad||*p){fprintf(stderr,"Invalid RGB frame; ignored\n");continue;}
  unsigned char row[22*3];for(int c=0;c<22;c++){int z=c*4/22;memcpy(row+3*c,rgb[z],3);}
  for(int r=0;r<6;r++){q=razer_chroma_extended_matrix_set_custom_frame((unsigned char)r,0,21,row);if(!send_checked(dev,&q,&a)){exit_code=4;break;}}
  if(exit_code)break;q=razer_chroma_extended_matrix_effect_custom_frame();if(!send_checked(dev,&q,&a)){exit_code=5;break;}
  puts("FRAME OK");
 }
 (*dev)->USBDeviceClose(dev);(*dev)->Release(dev);return exit_code;
}
