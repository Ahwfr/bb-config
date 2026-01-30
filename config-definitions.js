// Configuration definitions organized by category
const configDefinitions = {
“General Settings”: {
“$bb_version”: { type: “text”, label: “Version”, description: “Config file version” },
“$mod_menu_button_position”: { type: “number”, label: “Mod Menu Button Position”, description: “Position of the mod menu button” },
“$2d_glass_pane_textures”: { type: “boolean”, label: “2D Glass Pane Textures”, description: “Enable 2D glass pane textures” },
“$timer_effects_on_hud”: { type: “boolean”, label: “Timer Effects on HUD”, description: “Show timer effects on the HUD” },
“$item_flying_animation”: { type: “boolean”, label: “Item Flying Animation”, description: “Enable item flying animations” },
“$exit_confirmation_in_pause_screen”: { type: “boolean”, label: “Exit Confirmation”, description: “Show confirmation when exiting from pause screen” },
“$always_show_pause_screen_player_list”: { type: “boolean”, label: “Always Show Player List in Pause”, description: “Display player list in pause screen” },
“$show_paper_doll_in_pause_screen”: { type: “boolean”, label: “Paper Doll in Pause Screen”, description: “Show character model in pause screen” },
“$show_paper_doll_in_start_screen”: { type: “boolean”, label: “Paper Doll in Start Screen”, description: “Show character model in start screen” },
“$chat_profanity_filter”: { type: “boolean”, label: “Chat Profanity Filter”, description: “Enable profanity filter in chat” }
},

```
"HUD - Armor Display": {
    "$armor_hud": { type: "boolean", label: "Show Armor HUD", description: "Display armor durability on screen" },
    "$armor_hud_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$armor_hud_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" }
},

"HUD - Direction Display": {
    "$direction_hud": { type: "boolean", label: "Show Direction", description: "Display compass direction" },
    "$direction_hud_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$direction_hud_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$direction_hud_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 }
},

"HUD - CPS Counter": {
    "$cps_counter": { type: "boolean", label: "Show CPS Counter", description: "Display clicks per second" },
    "$cps_counter_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$cps_counter_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$cps_counter_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 }
},

"HUD - Day/Time Display": {
    "$day_time_viewer": { type: "boolean", label: "Show Day/Time", description: "Display in-game day and time" },
    "$day_time_viewer_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$day_time_viewer_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$day_time_viewer_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 }
},

"HUD - Speed Counter": {
    "$speed_counter": { type: "boolean", label: "Show Speed Counter", description: "Display movement speed" },
    "$speed_counter_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$speed_counter_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$speed_counter_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 }
},

"HUD - Tab List": {
    "$tab_list": { type: "boolean", label: "Show Tab List", description: "Enable tab list display" },
    "$tab_list_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$tab_list_player_avatars": { type: "boolean", label: "Show Player Avatars", description: "Display player heads in tab list" }
},

"HUD - Coordinates": {
    "$coords": { type: "boolean", label: "Show Coordinates", description: "Display XYZ coordinates" },
    "$coords_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$coords_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$coords_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$coords_text": { type: "boolean", label: "Show Coordinates Text", description: "Show XYZ labels" }
},

"HUD - Nether Coordinates": {
    "$nether_coords": { type: "boolean", label: "Show Nether Coordinates", description: "Display coordinate conversion" },
    "$nether_coords_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$nether_coords_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$nether_coords_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$nether_coords_shortened_texts": { type: "boolean", label: "Shortened Text", description: "Use abbreviated labels" },
    "$nether_coords_colored_texts": { type: "boolean", label: "Colored Text", description: "Use color coding" },
    "$nether_coords_overworld_to_nether_display": { type: "boolean", label: "Show Overworld→Nether", description: "Display overworld to nether conversion" },
    "$nether_coords_nether_to_overworld_display": { type: "boolean", label: "Show Nether→Overworld", description: "Display nether to overworld conversion" }
},

"HUD - Days Played": {
    "$days_played": { type: "boolean", label: "Show Days Played", description: "Display in-game days counter" },
    "$days_played_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$days_played_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$days_played_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$days_played_shortened_text": { type: "boolean", label: "Shortened Text", description: "Use abbreviated label" }
},

"HUD - Session Timer": {
    "$session_timer": { type: "boolean", label: "Show Session Timer", description: "Display play session time" },
    "$session_timer_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$session_timer_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$session_timer_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$session_timer_hours": { type: "boolean", label: "Show Hours", description: "Display hours in timer" },
    "$session_timer_minutes": { type: "boolean", label: "Show Minutes", description: "Display minutes in timer" },
    "$session_timer_seconds": { type: "boolean", label: "Show Seconds", description: "Display seconds in timer" }
},

"HUD - Inventory Display": {
    "$inventory_hud": { type: "boolean", label: "Show Inventory HUD", description: "Display inventory grid on screen" },
    "$inventory_hud_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$inventory_hud_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$inventory_hud_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$inventory_hud_numbers_opacity": { type: "number", label: "Numbers Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$inventory_hud_horizontal_grid_style": { type: "boolean", label: "Horizontal Grid Style", description: "Use horizontal layout" },
    "$inventory_hud_toggle": { type: "boolean", label: "Enable Toggle Button", description: "Show inventory toggle button" },
    "$inventory_hud_toggle_x_offset": { type: "number", label: "Toggle X Position", description: "Toggle button X offset" },
    "$inventory_hud_toggle_y_offset": { type: "number", label: "Toggle Y Position", description: "Toggle button Y offset" },
    "$inventory_hud_toggle_opacity": { type: "number", label: "Toggle Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 }
},

"HUD - Free Slots": {
    "$free_slots_viewer": { type: "boolean", label: "Show Free Slots", description: "Display available inventory slots" },
    "$free_slots_viewer_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$free_slots_viewer_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$free_slots_viewer_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$free_slots_viewer_show_icon": { type: "boolean", label: "Show Icon", description: "Display chest icon" },
    "$free_slots_viewer_color_indicators": { type: "boolean", label: "Color Indicators", description: "Use color coding" },
    "$free_slots_viewer_max_slots_text": { type: "boolean", label: "Show Max Slots", description: "Display maximum slots" }
},

"HUD - Durability Viewer": {
    "$durability_viewer": { type: "boolean", label: "Show Durability", description: "Display item durability" },
    "$durability_viewer_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$durability_viewer_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$durability_viewer_opacity": { type: "number", label: "Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$durability_viewer_show_icon": { type: "boolean", label: "Show Icon", description: "Display anvil icon" },
    "$durability_viewer_color_indicators": { type: "boolean", label: "Color Indicators", description: "Use color coding" },
    "$durability_viewer_total_durability_text": { type: "boolean", label: "Show Total Durability", description: "Display max durability" }
},

"HUD - Paper Doll": {
    "$paper_doll": { type: "boolean", label: "Show Paper Doll", description: "Display character model" },
    "$paper_doll_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$paper_doll_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$paper_doll_scale": { type: "number", label: "Scale", description: "Size of the character model", min: 1, max: 20 },
    "$paper_doll_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$paper_doll_live_model": { type: "boolean", label: "Live Model", description: "Update model in real-time" }
},

"Chat Settings": {
    "$chat": { type: "boolean", label: "Show Chat", description: "Enable chat display" },
    "$chat_x_size": { type: "number", label: "Chat Width", description: "Width of chat box", min: 10, max: 50 },
    "$chat_y_size": { type: "number", label: "Chat Height", description: "Height of chat box", min: 5, max: 30 },
    "$chat_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$chat_vertical_padding_size": { type: "number", label: "Vertical Padding", description: "Padding around chat", min: 0, max: 50 },
    "$chat_bottom_chat": { type: "boolean", label: "Bottom Chat", description: "Position chat at bottom" },
    "$chat_destroy_message_animation": { type: "boolean", label: "Destroy Message Animation", description: "Animate message removal" },
    "$chat_animations": { type: "boolean", label: "Chat Animations", description: "Enable chat animations" },
    "$chat_hud_toggle": { type: "boolean", label: "Chat Toggle Button", description: "Show chat toggle button" },
    "$chat_hud_toggle_x_offset": { type: "number", label: "Toggle X Position", description: "Toggle button X offset" },
    "$chat_hud_toggle_y_offset": { type: "number", label: "Toggle Y Position", description: "Toggle button Y offset" },
    "$chat_hud_toggle_opacity": { type: "number", label: "Toggle Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 }
},

"Chunk Minimap": {
    "$chunk_minimap": { type: "boolean", label: "Show Chunk Minimap", description: "Display chunk boundaries map" },
    "$chunk_minimap_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$chunk_minimap_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$chunk_minimap_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$chunk_minimap_grid_opacity": { type: "number", label: "Grid Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$chunk_minimap_outline_opacity": { type: "number", label: "Outline Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$chunk_minimap_outline_color": { type: "number", label: "Outline Color", description: "Color index for outline", min: 0, max: 15 },
    "$chunk_minimap_chunk_color": { type: "number", label: "Chunk Color", description: "Color index for chunks", min: 0, max: 15 },
    "$chunk_minimap_icon_color": { type: "number", label: "Icon Color", description: "Color index for icons", min: 0, max: 15 },
    "$chunk_minimap_icon_style": { type: "number", label: "Icon Style", description: "Icon appearance style", min: 0, max: 10 },
    "$chunk_minimap_directions_opacity": { type: "number", label: "Directions Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$chunk_minimap_directions_color": { type: "number", label: "Directions Color", description: "Color index for directions", min: 0, max: 15 },
    "$chunk_minimap_directions_inner_padding_size": { type: "number", label: "Directions Padding", description: "Padding around directions", min: 0, max: 30 },
    "$chunk_minimap_show_directions": { type: "boolean", label: "Show Directions", description: "Display compass directions" },
    "$chunk_minimap_directions_small_font": { type: "boolean", label: "Small Direction Font", description: "Use smaller font for directions" },
    "$chunk_minimap_directions_toggle_directions_and_coordinates": { type: "boolean", label: "Toggle Directions/Coords", description: "Switch between directions and coordinates" },
    "$chunk_minimap_greater_grid_range": { type: "boolean", label: "Greater Grid Range", description: "Expand grid display range" },
    "$chunk_minimap_hud_toggle": { type: "boolean", label: "Minimap Toggle Button", description: "Show minimap toggle button" },
    "$chunk_minimap_hide_also_chunk_position_and_location_texts": { type: "boolean", label: "Hide Position/Location Text", description: "Hide additional text displays" },
    "$chunk_minimap_show_chunk_position": { type: "boolean", label: "Show Chunk Position", description: "Display current chunk position" },
    "$chunk_minimap_show_chunk_location": { type: "boolean", label: "Show Chunk Location", description: "Display chunk location info" }
},

"Items Counter": {
    "$items_counter": { type: "boolean", label: "Show Items Counter", description: "Count specific items in inventory" },
    "$items_counter_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$items_counter_max_slots_text": { type: "boolean", label: "Show Max Slots", description: "Display maximum slots" },
    "$items_counter_enable_splash_potions": { type: "boolean", label: "Count Splash Potions", description: "Track splash potion count" },
    "$items_counter_enable_stew": { type: "boolean", label: "Count Stew", description: "Track stew count" },
    "$items_counter_enable_totem": { type: "boolean", label: "Count Totem", description: "Track totem of undying count" },
    "$items_counter_enable_arrow": { type: "boolean", label: "Count Arrows", description: "Track arrow count" },
    "$items_counter_arrow_precise_stack_count": { type: "boolean", label: "Precise Arrow Count", description: "Show exact arrow count" },
    "$items_counter_enable_custom": { type: "boolean", label: "Count Custom Item", description: "Track custom item" }
},

"Debug Menu": {
    "$debug_menu": { type: "boolean", label: "Show Debug Menu", description: "Display debug information" },
    "$debug_menu_background_opacity": { type: "number", label: "Background Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$debug_menu_hud_toggle": { type: "boolean", label: "Debug Toggle Button", description: "Show debug menu toggle" },
    "$debug_menu_left_side_coords": { type: "boolean", label: "Show Coordinates", description: "Display XYZ coordinates" },
    "$debug_menu_left_side_chunk": { type: "boolean", label: "Show Chunk Info", description: "Display chunk information" },
    "$debug_menu_left_side_nether_coords_overworld_to_nether": { type: "boolean", label: "Overworld→Nether Coords", description: "Show coordinate conversion" },
    "$debug_menu_left_side_nether_coords_nether_to_overworld": { type: "boolean", label: "Nether→Overworld Coords", description: "Show coordinate conversion" },
    "$debug_menu_left_side_days": { type: "boolean", label: "Show Days", description: "Display in-game days" },
    "$debug_menu_left_side_gamemode": { type: "boolean", label: "Show Gamemode", description: "Display current gamemode" },
    "$debug_menu_left_side_world_name": { type: "boolean", label: "Show World Name", description: "Display world name" },
    "$debug_menu_left_side_input": { type: "boolean", label: "Show Input Info", description: "Display input method" },
    "$debug_menu_left_side_operating_system": { type: "boolean", label: "Show OS", description: "Display operating system" },
    "$debug_menu_left_side_xp_level": { type: "boolean", label: "Show XP Level", description: "Display experience level" },
    "$debug_menu_left_side_item_aux_id": { type: "boolean", label: "Show Item Aux ID", description: "Display item auxiliary ID" },
    "$debug_menu_left_side_item_id": { type: "boolean", label: "Show Item ID", description: "Display item numerical ID" },
    "$debug_menu_left_side_items": { type: "boolean", label: "Show Items", description: "Display item information" },
    "$debug_menu_right_side_raw_input_text": { type: "boolean", label: "Show Raw Input", description: "Display raw input text" },
    "$debug_menu_right_side_scoreboard": { type: "boolean", label: "Show Scoreboard", description: "Display scoreboard info" },
    "$debug_menu_right_side_bossbar": { type: "boolean", label: "Show Bossbar", description: "Display bossbar info" },
    "$debug_menu_right_side_title": { type: "boolean", label: "Show Title", description: "Display title text info" },
    "$debug_menu_right_side_subtitle": { type: "boolean", label: "Show Subtitle", description: "Display subtitle info" },
    "$debug_menu_right_side_actionbar": { type: "boolean", label: "Show Actionbar", description: "Display actionbar info" },
    "$debug_menu_right_side_tip": { type: "boolean", label: "Show Tip", description: "Display tip info" },
    "$debug_menu_right_side_jukebox": { type: "boolean", label: "Show Jukebox", description: "Display jukebox info" },
    "$debug_menu_right_side_item": { type: "boolean", label: "Show Item", description: "Display item info" }
},

"Crosshair": {
    "$crosshair_item_count": { type: "boolean", label: "Show Item Count at Crosshair", description: "Display item count near crosshair" },
    "$crosshair_item_count_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$crosshair_item_count_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$crosshair_item_count_show_slot_indexes": { type: "boolean", label: "Show Slot Indexes", description: "Display slot numbers" },
    "$crosshair_item_count_use_config_slot_indexes": { type: "boolean", label: "Use Config Slot Indexes", description: "Use custom slot numbering" },
    "$crosshair_item_count_show_count_when_slot_is_empty": { type: "boolean", label: "Show Count When Empty", description: "Display zero when slot is empty" }
},

"Editor - Crosshair": {
    "$editor_crosshair_default_preset_index": { type: "number", label: "Default Preset", description: "Crosshair preset index", min: 0, max: 10 },
    "$editor_crosshair_size": { type: "number", label: "Crosshair Size", description: "Size of crosshair", min: 1, max: 20 },
    "$editor_crosshair_opacity": { type: "number", label: "Crosshair Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$editor_crosshair_color": { type: "number", label: "Crosshair Color", description: "Color index", min: 0, max: 15 },
    "$editor_crosshair_chroma_color": { type: "boolean", label: "Chroma Color", description: "Rainbow color effect" },
    "$editor_crosshair_visible_when_hud_is_hidden": { type: "boolean", label: "Visible When HUD Hidden", description: "Show crosshair when HUD is off" },
    "$editor_crosshair_only_visible_when_using_controller_input": { type: "boolean", label: "Only With Controller", description: "Show only when using controller" }
},

"Editor - Hotbars": {
    "$editor_hotbars_opacity": { type: "number", label: "Hotbar Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$editor_hotbars_selected_hotbar_opacity": { type: "number", label: "Selected Slot Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$editor_hotbars_numbers_opacity": { type: "number", label: "Numbers Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$editor_hotbars_selected_hotbar_opacity_animation": { type: "boolean", label: "Selection Opacity Animation", description: "Animate selection opacity" },
    "$editor_hotbars_selected_hotbar_size_animation": { type: "boolean", label: "Selection Size Animation", description: "Animate selection size" },
    "$editor_hotbars_show_default_layout": { type: "boolean", label: "Show Default Layout", description: "Use default hotbar layout" },
    "$editor_hotbars_default_layout_x_offset": { type: "number", label: "Default Layout X", description: "X position of default layout" },
    "$editor_hotbars_default_layout_y_offset": { type: "number", label: "Default Layout Y", description: "Y position of default layout" },
    "$editor_hotbars_show_stack_count_in_creative": { type: "boolean", label: "Stack Count in Creative", description: "Show stack count in creative mode" },
    "$editor_hotbars_toggle_normal_and_medium_scale": { type: "boolean", label: "Toggle Scale Size", description: "Switch between normal and medium scale" },
    "$editor_hotbars_toggle_between_horizontal_or_vertical_layout": { type: "boolean", label: "Toggle Layout Direction", description: "Switch between horizontal and vertical" },
    "$editor_hotbars_use_3x3_grid_layout": { type: "boolean", label: "Use 3x3 Grid", description: "Display hotbar as 3x3 grid" },
    "$editor_hotbars_show_inventory_button": { type: "boolean", label: "Show Inventory Button", description: "Display inventory access button" },
    "$editor_hotbars_toggle_left_and_right_inventory_button": { type: "boolean", label: "Toggle Button Side", description: "Switch inventory button position" },
    "$editor_hotbars_inventory_button_positon": { type: "number", label: "Inventory Button Position", description: "Position index for inventory button", min: 0, max: 10 }
},

"Vanilla UI Elements": {
    "$settings_vanilla_bossbar_show_element": { type: "boolean", label: "Show Bossbar", description: "Display boss health bar" },
    "$settings_vanilla_bossbar_vertical_padding_size": { type: "number", label: "Bossbar Padding", description: "Vertical padding for bossbar", min: 0, max: 50 },
    "$settings_vanilla_scoreboard_show_element": { type: "boolean", label: "Show Scoreboard", description: "Display scoreboard" },
    "$settings_vanilla_scoreboard_background_opacity": { type: "number", label: "Scoreboard Background", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$settings_vanilla_scoreboard_show_numbers": { type: "boolean", label: "Show Scoreboard Numbers", description: "Display numbers in scoreboard" },
    "$settings_vanilla_scoreboard_override_server_scoreboard": { type: "boolean", label: "Override Server Scoreboard", description: "Replace server scoreboard" },
    "$settings_vanilla_title_show_element": { type: "boolean", label: "Show Title", description: "Display title text" },
    "$settings_vanilla_title_background_opacity": { type: "number", label: "Title Background", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$settings_vanilla_subtitle_show_element": { type: "boolean", label: "Show Subtitle", description: "Display subtitle text" },
    "$settings_vanilla_subtitle_background_opacity": { type: "number", label: "Subtitle Background", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$settings_vanilla_tip_show_element": { type: "boolean", label: "Show Tip", description: "Display tip messages" },
    "$settings_vanilla_tip_background_opacity": { type: "number", label: "Tip Background", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$settings_vanilla_actionbar_show_element": { type: "boolean", label: "Show Actionbar", description: "Display actionbar text" },
    "$settings_vanilla_actionbar_background_opacity": { type: "number", label: "Actionbar Background", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$settings_vanilla_item_name_show_element": { type: "boolean", label: "Show Item Name", description: "Display item name on select" },
    "$settings_vanilla_item_name_background_opacity": { type: "number", label: "Item Name Background", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$settings_vanilla_item_name_java_style_layout": { type: "boolean", label: "Java Style Item Name", description: "Use Java Edition style layout" },
    "$settings_vanilla_jukebox_show_element": { type: "boolean", label: "Show Jukebox Info", description: "Display jukebox now playing" },
    "$settings_vanilla_jukebox_background_opacity": { type: "number", label: "Jukebox Background", description: "0-10, higher = more opaque", min: 0, max: 10 }
},

"Miscellaneous Settings": {
    "$settings_misc_safe_area_size": { type: "number", label: "Safe Area Size", description: "UI safe area padding", min: 0, max: 10 },
    "$settings_misc_show_touch_circle": { type: "boolean", label: "Show Touch Circle", description: "Display touch indicator (mobile)" },
    "$settings_misc_show_vignette": { type: "boolean", label: "Show Vignette", description: "Display screen vignette effect" },
    "$settings_misc_show_effects_icons": { type: "boolean", label: "Show Effect Icons", description: "Display potion effect icons" }
},

"Inventory Features": {
    "$inventory_armor_durability": { type: "boolean", label: "Show Armor Durability", description: "Display armor durability in inventory" },
    "$inventory_armor_durability_color_indicators": { type: "boolean", label: "Color Indicators", description: "Use color coding for durability" },
    "$inventory_armor_durability_total_durability_text": { type: "boolean", label: "Show Total Durability", description: "Display max durability values" },
    "$inventory_quick_craft_button": { type: "boolean", label: "Quick Craft Button", description: "Show quick crafting button" },
    "$furnace_progress_percentages": { type: "boolean", label: "Furnace Progress %", description: "Show furnace progress as percentage" },
    "$brewing_stand_progress_percentages": { type: "boolean", label: "Brewing Stand Progress %", description: "Show brewing progress as percentage" }
},

"Slot Switcher": {
    "$slot_switcher": { type: "boolean", label: "Enable Slot Switcher", description: "Quick switch between two slots" },
    "$slot_switcher_x_offset": { type: "number", label: "X Position", description: "Horizontal position offset" },
    "$slot_switcher_y_offset": { type: "number", label: "Y Position", description: "Vertical position offset" },
    "$slot_switcher_opacity": { type: "number", label: "Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 },
    "$slot_switcher_first_slot_index": { type: "number", label: "First Slot Index", description: "First slot for switching", min: 0, max: 8 },
    "$slot_switcher_second_slot_index": { type: "number", label: "Second Slot Index", description: "Second slot for switching", min: 0, max: 8 },
    "$slot_switcher_medium_button_scale": { type: "boolean", label: "Medium Button Scale", description: "Use medium-sized button" }
},

"Mobile Features": {
    "$mobile_shortcuts": { type: "boolean", label: "Enable Mobile Shortcuts", description: "Show mobile-specific shortcuts" },
    "$mobile_shortcuts_static_mode": { type: "boolean", label: "Static Mode", description: "Keep shortcuts always visible" },
    "$mobile_shortcuts_vanilla_minecraft_buttons_style": { type: "boolean", label: "Vanilla Button Style", description: "Use default Minecraft button style" },
    "$mobile_buttons_dropdown": { type: "boolean", label: "Mobile Buttons Dropdown", description: "Show collapsible button menu" },
    "$mobile_buttons_dropdown_x_offset": { type: "number", label: "Dropdown X Position", description: "Horizontal position offset" },
    "$mobile_buttons_dropdown_y_offset": { type: "number", label: "Dropdown Y Position", description: "Vertical position offset" },
    "$mobile_buttons_dropdown_background_opacity": { type: "number", label: "Dropdown Background", description: "0-10, higher = more opaque", min: 0, max: 10 }
},

"Lightener": {
    "$lightener": { type: "boolean", label: "Enable Lightener", description: "Brighten dark areas" },
    "$lightener_opacity": { type: "number", label: "Lightener Opacity", description: "0-10, higher = brighter", min: 0, max: 10 },
    "$lightener_torch_color_filter": { type: "boolean", label: "Torch Color Filter", description: "Apply warm color tint" },
    "$lightener_hud_toggle": { type: "boolean", label: "Lightener Toggle Button", description: "Show toggle button" },
    "$lightener_hud_toggle_x_offset": { type: "number", label: "Toggle X Position", description: "Toggle button X offset" },
    "$lightener_hud_toggle_y_offset": { type: "number", label: "Toggle Y Position", description: "Toggle button Y offset" },
    "$lightener_hud_toggle_opacity": { type: "number", label: "Toggle Opacity", description: "0-10, higher = more opaque", min: 0, max: 10 }
},

"Hotbar Labels": {
    "$hotbar_1": { type: "text", label: "Slot 1 Label", description: "Custom label for hotbar slot 1" },
    "$hotbar_2": { type: "text", label: "Slot 2 Label", description: "Custom label for hotbar slot 2" },
    "$hotbar_3": { type: "text", label: "Slot 3 Label", description: "Custom label for hotbar slot 3" },
    "$hotbar_4": { type: "text", label: "Slot 4 Label", description: "Custom label for hotbar slot 4" },
    "$hotbar_5": { type: "text", label: "Slot 5 Label", description: "Custom label for hotbar slot 5" },
    "$hotbar_6": { type: "text", label: "Slot 6 Label", description: "Custom label for hotbar slot 6" },
    "$hotbar_7": { type: "text", label: "Slot 7 Label", description: "Custom label for hotbar slot 7" },
    "$hotbar_8": { type: "text", label: "Slot 8 Label", description: "Custom label for hotbar slot 8" },
    "$hotbar_9": { type: "text", label: "Slot 9 Label", description: "Custom label for hotbar slot 9" }
}
```

};

// Default sample configuration
const defaultConfig = {
“$bb_version”: “8.2”,
“$armor_hud”: true,
“$armor_hud_x_offset”: 40,
“$armor_hud_y_offset”: 30,
“$direction_hud”: true,
“$direction_hud_x_offset”: 20,
“$direction_hud_y_offset”: 3,
“$direction_hud_background_opacity”: 6,
“$cps_counter”: true,
“$cps_counter_x_offset”: 40,
“$cps_counter_y_offset”: 38,
“$cps_counter_background_opacity”: 6,
“$day_time_viewer”: true,
“$day_time_viewer_x_offset”: 0,
“$day_time_viewer_y_offset”: 38,
“$day_time_viewer_background_opacity”: 6,
“$speed_counter”: true,
“$speed_counter_x_offset”: 40,
“$speed_counter_y_offset”: 40,
“$speed_counter_background_opacity”: 6,
“$tab_list”: true,
“$tab_list_background_opacity”: 6,
“$tab_list_player_avatars”: true,
“$coords”: true,
“$coords_x_offset”: 0,
“$coords_y_offset”: 0,
“$coords_background_opacity”: 6,
“$coords_text”: true,
“$inventory_hud”: true,
“$inventory_hud_x_offset”: 20,
“$inventory_hud_y_offset”: 31,
“$inventory_hud_background_opacity”: 6,
“$paper_doll”: true,
“$paper_doll_x_offset”: 40,
“$paper_doll_y_offset”: 0,
“$paper_doll_scale”: 8,
“$paper_doll_live_model”: true,
“$chat”: true,
“$chat_x_size”: 28,
“$chat_y_size”: 12,
“$chat_background_opacity”: 6
};
