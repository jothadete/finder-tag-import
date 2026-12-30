class TAbstractFile{constructor(p){this.path=p}}
class TFile extends TAbstractFile{constructor(p){super(p);this.extension=p.split('.').pop()}}
class TFolder extends TAbstractFile{isRoot(){return this.path==='/'}}
class Plugin{constructor(app){this.app=app;this.commands=[]}async loadData(){return this.data}addSettingTab(){}addCommand(c){this.commands.push(c)}registerEvent(){}}
class Notice{constructor(t){Notice.log.push(t)}};Notice.log=[];
class Modal{constructor(app){this.app=app}open(){Modal.opened++;this.ok=Modal.answer;this.done(this.ok)}};Modal.opened=0;Modal.answer=true;
module.exports={TAbstractFile,TFile,TFolder,Plugin,Notice,Modal,PluginSettingTab:class{},Setting:class{},Platform:{isMacOS:true},getLanguage:()=>'de',FileSystemAdapter:class{}}
