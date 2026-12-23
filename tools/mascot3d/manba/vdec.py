import bpy,numpy as np
z=np.load('v_g.npz');bpy.ops.wm.read_factory_settings(use_empty=True)
me=bpy.data.meshes.new('v');me.from_pydata(z['V'].tolist(),[],z['F'].tolist());o=bpy.data.objects.new('v',me);bpy.context.scene.collection.objects.link(o)
vg=o.vertex_groups.new(name='k');w=np.where(z['face']|z['arm'],1.,np.where(z['tail'],.25,.65));[vg.add(np.nonzero(w==u)[0].tolist(),float(u),'REPLACE') for u in np.unique(w)]
m=o.modifiers.new('d','DECIMATE');m.ratio=.17;m.vertex_group='k';m.invert_vertex_group=True;m.vertex_group_factor=.6
e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles();V=np.empty(len(e.vertices)*3);e.vertices.foreach_get('co',V);F=np.empty(len(e.loop_triangles)*3,int);e.loop_triangles.foreach_get('vertices',F);np.savez('v_l.npz',V=V.reshape(-1,3),F=F.reshape(-1,3));print(len(V)//3)
