const $ = id => document.getElementById(id);
function statusText() {
  $('options').hidden=!$('ai').checked;
  $('status').textContent = $('enabled').checked ? '● 보호 중' : '○ 보호 꺼짐';
}
chrome.storage.local.get({enabled:true,solo:true,extra:'',ai:false,threshold:75}, data => {
  $('threshold').value=data.threshold;
  $('threshold').oninput=()=>$('points').value=$('threshold').value+' / 100점';
  $('threshold').oninput();
  $('threshold').onchange=async()=>{
    await chrome.storage.local.set({threshold:Number($('threshold').value)});
    $('saved').textContent='기준을 저장했습니다.';
  };
  for (const id of ['enabled','solo','ai']) {
    $(id).checked = data[id];
    $(id).onchange = async () => {
      await chrome.storage.local.set({[id]:$(id).checked});
      statusText();
      $('saved').textContent='설정이 적용되었습니다.';
    };
  }
  statusText();
  $('extra').value = data.extra;
  $('extra').oninput=()=> $('saved').textContent='저장 전';
  document.querySelector('button').onclick=async()=>{
    await chrome.storage.local.set({extra:$('extra').value.trim()});
    $('saved').textContent='차단어를 저장했습니다.';
  };
});
