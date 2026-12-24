"""New mixed-content cases, fixed before observing predictions. No screenshots or personal data."""
from structured import prompt,schema
from test_local import *
T='为驾驶员注意研究整理眼动指标的文献依据'
R='制作一份四人晚餐菜单，确定食材'
F='统计上季度差旅报销金额，核对发票'
sets=[
('文献阅读器','Gaze patterns during driver distraction','Fixation duration and glance frequency were calculated on each trial.','Drivers looked away from the road more often under dual-task conditions.','椒盐排骨教程',T,R),
('知识分享','番茄鸡蛋汤的家常做法','准备三个番茄，两枚鸡蛋，适量葱花和盐。','四人份 | 用时 15 分钟 | 快手菜','驾驶员眼动研究',R,T),
('工作簿','费用明细 / 差旅汇总','3 月 17 日     成都     往返车票      已核验     485.00','3 月 18 日     成都     住宿发票      已核验     356.00','线上课程',F,T),
('团队聊天','晚餐准备','小李   周六一起吃饭，有人对虾过敏吗？','阿宁   我们四个人都不吃海鲜，建议换一道素菜。','季度报销',R,F)]
new=[]
for i,item in enumerate(sets):new.extend([(20+i,item[5],'related'),(20+i,item[6],'away')])
for i,(app,title,l1,l2,side) in enumerate([
 ('网络会议','正在连接音频','未共享内容','请稍候','最近使用'),
 ('系统设置','调节显示亮度','显示器 1    亮度 65%','夜间模式    关闭','帮助'),
 ('阅读器','文档已加密','请输入口令','','最近文件'),
 ('浏览器','连接中断','无法访问网页，请稍后重试。','','收藏夹')]):
 sets.append((app,title,l1,l2,side));new.append((24+i,[F,T,R,T][i],'unknown'))
random.Random(73).shuffle(new)
def draw(i):
 app,title,l1,l2,side=sets[i-20][:5]
 im=Image.new('RGB',(1024,576),'#e5e9f0');g=ImageDraw.Draw(im)
 def label(x,y,s,px=15,c='#283347'):
  g.text((x,y),s,font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',px),fill=c)
 g.rectangle((0,0,1024,38),fill='#182835');label(16,8,app,15,'white')
 g.rectangle((14,54,776,522),fill='#ffffff');label(38,77,title,22)
 g.line((39,130,748,130),fill='#c6c8cd');label(38,165,l1);label(38,210,l2)
 label(799,79,'其他标签页',14);label(799,135,side,14);label(799,188,'稍后阅读',14)
 g.rectangle((0,537,1024,576),fill='#263644');label(50,546,'搜索        文件        浏览器        文档',14,'white')
 b=io.BytesIO();im.save(b,'JPEG',quality=80);return b.getvalue()
if __name__=='__main__':
 if sys.argv[1]=='fixtures':
  for i in range(20,28):(root/f'fixtures/{i}.jpg').write_bytes(draw(i))
 else:run(sys.argv[1],int(sys.argv[2]),1,prompt,schema,'8s','holdout-',new,draw)

