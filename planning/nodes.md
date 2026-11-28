Nodes

Color Correct node
- input: image (rgb(a)), mask(black and white) 
- adjust hue, saturation, value

remove background
- input: image (rgb(a))
- output: image (rgb(a)), mask(black and white)
- detect the main subject and mask out the background (can be accomplished by an ai agent, but I want to use a cheap model, if it can accomlish the teask)

lerp nodes
- input: image (rgb(a)), mask(black and white)
- layer two images on top of other, using the mask as a guide for the blend between the two images. You should be able to use the blendmodes multiply, screen, overlay

